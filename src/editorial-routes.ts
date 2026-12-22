import express from "express";
import { z } from "zod";
import { buildInstagramAnalytics } from "./instagram-analytics.js";
import { buildInstagramContentRecommendations, type ContentMarket } from "./instagram-recommendations.js";
import { buildWeeklyEditorialDrafts } from "./editorial-planner.js";
import type { EditorialStore } from "./editorial-store.js";

type EditorialServices = {
  getInstagramOverview: (profileArguments: Record<string, unknown>, mediaArguments: Record<string, unknown>) => Promise<unknown>;
};
const querySchema = z.object({
  market: z.enum(["PT", "BR"]).default("PT"),
  week: z.string().regex(/^\d{4}-W\d{2}$/).optional(),
});
const saveSchema = z.object({
  market: z.enum(["PT", "BR"]),
  week: z.string().regex(/^\d{4}-W\d{2}$/),
  drafts: z.array(z.object({
    id: z.string().min(1).max(160), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    channel: z.enum(["feed", "stories"]), format: z.string().min(1).max(40),
    theme: z.string().min(1).max(300), caption: z.string().min(1).max(2200),
  })).min(1).max(20),
});
const editSchema = z.object({ caption: z.string().trim().min(1).max(2200) });
const decisionSchema = z.object({ note: z.string().max(500).optional() });

export function createEditorialRouter(services: EditorialServices, dashboardPassword: string | undefined, store: EditorialStore) {
  const router = express.Router();
  router.use("/api/editorial", (req, res, next) => {
    if (!dashboardPassword) { res.status(503).json({ ok:false, error:"Set DASHBOARD_PASSWORD before exposing this dashboard." }); return; }
    if (req.header("x-dashboard-password") !== dashboardPassword) { res.status(401).json({ ok:false, error:"Unauthorized" }); return; }
    next();
  });

  router.get("/api/editorial/plan", async (req, res) => {
    const parsed = querySchema.safeParse(req.query);
    if (!parsed.success) { res.status(400).json({ ok:false, error:"Market must be PT or BR and week must use YYYY-Www." }); return; }
    try {
      const overview = await services.getInstagramOverview({}, {}) as { profile?: unknown; media?: { data?: unknown } };
      if (!overview?.profile || !Array.isArray(overview.media?.data)) { res.status(502).json({ ok:false, error:"Instagram overview did not contain a profile and media collection." }); return; }
      const analytics = buildInstagramAnalytics(overview.profile, overview.media.data);
      const recommendations = buildInstagramContentRecommendations(analytics, parsed.data.market as ContentMarket);
      const plan = buildWeeklyEditorialDrafts(recommendations.recommendations, parsed.data.market as ContentMarket, parsed.data.week);
      res.json({ ok:true, readOnly:true, source:"live_instagram_recent_media", evidence:recommendations.evidence, sample:recommendations.sample, plan, limitations:recommendations.limitations });
    } catch (error) { res.status(502).json({ ok:false, error:error instanceof Error ? error.message : "Editorial plan failed." }); }
  });

  router.get("/api/editorial/drafts", (req, res) => {
    const market = req.query.market;
    const week = req.query.week;
    if (market !== undefined && market !== "PT" && market !== "BR") { res.status(400).json({ok:false,error:"Market must be PT or BR."}); return; }
    if (week !== undefined && (typeof week !== "string" || !/^\d{4}-W\d{2}$/.test(week))) { res.status(400).json({ok:false,error:"Week must use YYYY-Www."}); return; }
    res.json({ok:true,drafts:store.listDrafts({market:market as "PT"|"BR"|undefined,week:week as string|undefined})});
  });

  router.post("/api/editorial/drafts", (req, res) => {
    const parsed = saveSchema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ok:false,error:"Invalid drafts payload.",details:parsed.error.flatten()}); return; }
    if (parsed.data.drafts.some((draft) => !draft.id.startsWith(parsed.data.week))) { res.status(400).json({ok:false,error:"Every draft ID must belong to the requested ISO week."}); return; }
    const drafts = store.saveDrafts(parsed.data.drafts.map((draft) => ({...draft, market:parsed.data.market, week:parsed.data.week})));
    res.status(201).json({ok:true,drafts,publicationEnabled:false});
  });

  router.put("/api/editorial/drafts/:id", (req, res) => {
    const parsed = editSchema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ok:false,error:"Caption must contain 1–2200 characters."}); return; }
    const draft = store.editDraft(req.params.id!, parsed.data.caption);
    if (!draft) { res.status(409).json({ok:false,error:"Draft not found or locked after approval."}); return; }
    res.json({ok:true,draft,publicationEnabled:false});
  });

  for (const decision of ["approve","reject"] as const) {
    router.post(`/api/editorial/drafts/:id/${decision}`, (req, res) => {
      const parsed = decisionSchema.safeParse(req.body ?? {});
      if (!parsed.success) { res.status(400).json({ok:false,error:"Invalid decision note."}); return; }
      const draft = store.setDecision(req.params.id!, decision === "approve" ? "approved" : "rejected", parsed.data.note);
      if (!draft) { res.status(409).json({ok:false,error:"Draft not found or already approved."}); return; }
      res.json({ok:true,draft,publicationEnabled:false,message:decision === "approve" ? "Approved locally. This does not publish to Instagram." : "Rejection recorded locally."});
    });
  }

  router.get("/api/editorial/drafts/:id/history", (req, res) => {
    if (!store.getDraft(req.params.id!)) { res.status(404).json({ok:false,error:"Draft not found."}); return; }
    res.json({ok:true,events:store.history(req.params.id!)});
  });
  return router;
}
