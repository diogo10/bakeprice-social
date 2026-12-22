import express from "express";
import { z } from "zod";
import { buildInstagramAnalytics } from "./instagram-analytics.js";
import { buildInstagramContentRecommendations, type ContentMarket } from "./instagram-recommendations.js";
import { buildWeeklyEditorialDrafts } from "./editorial-planner.js";

type EditorialServices = {
  getInstagramOverview: (profileArguments: Record<string, unknown>, mediaArguments: Record<string, unknown>) => Promise<unknown>;
};

const querySchema = z.object({
  market: z.enum(["PT", "BR"]).default("PT"),
  week: z.string().regex(/^\d{4}-W\d{2}$/).optional(),
});

export function createEditorialRouter(services: EditorialServices, dashboardPassword?: string) {
  const router = express.Router();
  router.get("/api/editorial/plan", async (req, res) => {
    if (!dashboardPassword) {
      res.status(503).json({ ok: false, error: "Set DASHBOARD_PASSWORD before exposing this dashboard." });
      return;
    }
    if (req.header("x-dashboard-password") !== dashboardPassword) {
      res.status(401).json({ ok: false, error: "Unauthorized" });
      return;
    }
    const parsed = querySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: "Market must be PT or BR and week must use YYYY-Www." });
      return;
    }
    try {
      const overview = await services.getInstagramOverview({}, {}) as { profile?: unknown; media?: { data?: unknown } };
      if (!overview?.profile || !Array.isArray(overview.media?.data)) {
        res.status(502).json({ ok: false, error: "Instagram overview did not contain a profile and media collection." });
        return;
      }
      const analytics = buildInstagramAnalytics(overview.profile, overview.media.data);
      const recommendations = buildInstagramContentRecommendations(analytics, parsed.data.market as ContentMarket);
      const plan = buildWeeklyEditorialDrafts(recommendations.recommendations, parsed.data.market as ContentMarket, parsed.data.week);
      res.json({
        ok: true,
        readOnly: true,
        source: "live_instagram_recent_media",
        evidence: recommendations.evidence,
        sample: recommendations.sample,
        plan,
        limitations: recommendations.limitations,
      });
    } catch (error) {
      res.status(502).json({ ok: false, error: error instanceof Error ? error.message : "Editorial plan failed." });
    }
  });
  return router;
}
