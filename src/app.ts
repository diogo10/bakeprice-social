import express from "express";
import helmet from "helmet";
import { z } from "zod";
import { buildInstagramAnalytics } from "./instagram-analytics.js";
import { buildInstagramPerformanceComparison, compareWeeklySnapshots, createFileSnapshotStore, createWeeklySnapshot, type SnapshotStore } from "./instagram-insights.js";
import { buildInstagramContentRecommendations, type ContentMarket } from "./instagram-recommendations.js";
import { createEditorialRouter } from "./editorial-routes.js";
import { createSqliteEditorialStore, type EditorialStore } from "./editorial-store.js";
import { openInstagramInSafari, createSqliteInstagramEngagementStore, type InstagramEngagementStore, type EngagementStatus } from "./instagram-engagement.js";
import { discoverVisibleInstagramPosts } from "./safari-discovery.js";
import { scoreBakePriceRelevance } from "./instagram-relevance.js";
import { classifyInstagramCandidates, DEFAULT_OPENCODE_MODEL } from "./instagram-ai-classifier.js";

export interface InstagramServices {
  getInstagramConnectionDiagnostics: () => Promise<unknown>;
  getInstagramSessionStatus: () => Promise<unknown>;
  listInstagramTools: () => Promise<unknown>;
  getInstagramReadToolSchemas: () => Promise<unknown>;
  getInstagramProfile: (arguments_: Record<string, unknown>) => Promise<unknown>;
  getInstagramRecentMedia: (arguments_: Record<string, unknown>) => Promise<unknown>;
  getInstagramOverview: (profileArguments: Record<string, unknown>, mediaArguments: Record<string, unknown>) => Promise<unknown>;
}

const instagramReadArgumentsSchema = z.record(z.string(), z.unknown()).default({});

export const draftSchema = z.object({
  caption: z.string().min(1).max(2200),
  mediaUrl: z.string().url(),
  market: z.enum(["PT", "BR"]),
  format: z.enum(["image", "carousel"]).default("image"),
});

export function createApp(
  services: InstagramServices,
  dashboardPassword = process.env.DASHBOARD_PASSWORD,
  snapshotStore: SnapshotStore = createFileSnapshotStore(),
  editorialStore: EditorialStore = createSqliteEditorialStore(":memory:"),
  engagementStore: InstagramEngagementStore = createSqliteInstagramEngagementStore(":memory:"),
) {
  const app = express();

  // Local dashboard runs over HTTP; avoid CSP upgrading localhost assets to HTTPS.
  // Keep the upgrade directive in production deployments served over HTTPS.
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        "upgrade-insecure-requests": process.env.NODE_ENV === "production" ? [] : null,
      },
    },
  }));
  app.use(express.json({ limit: "1mb" }));
  app.use(express.static("public"));

  function requireDashboardPassword(
    req: express.Request,
    res: express.Response,
    next: express.NextFunction,
  ) {
    if (!dashboardPassword) {
      res.status(503).json({
        error: "Set DASHBOARD_PASSWORD before exposing this dashboard.",
      });
      return;
    }

    const supplied = req.header("x-dashboard-password");
    if (!supplied || supplied !== dashboardPassword) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    next();
  }

  function safeErrorMessage(error: unknown): string {
    if (error instanceof Error) return error.message;
    return "Unknown integration error";
  }

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      service: "bakeprice-social",
      version: "0.1.1",
    });
  });

  app.get(
    "/api/instagram/connection",
    requireDashboardPassword,
    async (_req, res) => {
      try {
        const connection = await services.getInstagramConnectionDiagnostics();
        res.json({ ok: true, connection });
      } catch (error) {
        res.status(502).json({ ok: false, error: safeErrorMessage(error) });
      }
    },
  );

  app.get(
    "/api/instagram/session",
    requireDashboardPassword,
    async (_req, res) => {
      try {
        const session = await services.getInstagramSessionStatus();
        res.json({ ok: true, session });
      } catch (error) {
        res.status(502).json({ ok: false, error: safeErrorMessage(error) });
      }
    },
  );

  app.get(
    "/api/instagram/tools",
    requireDashboardPassword,
    async (_req, res) => {
      try {
        const tools = await services.listInstagramTools();
        res.json({ ok: true, tools });
      } catch (error) {
        res.status(502).json({ ok: false, error: safeErrorMessage(error) });
      }
    },
  );

  app.get(
    "/api/instagram/read-tools/schemas",
    requireDashboardPassword,
    async (_req, res) => {
      try {
        const schemas = await services.getInstagramReadToolSchemas();
        res.json({
          ok: true,
          readOnly: true,
          schemas,
          message: "Input schemas only; no Instagram tool was executed.",
        });
      } catch (error) {
        res.status(502).json({ ok: false, error: safeErrorMessage(error) });
      }
    },
  );

  app.post(
    "/api/instagram/profile/read",
    requireDashboardPassword,
    async (req, res) => {
      const parsed = instagramReadArgumentsSchema.safeParse(req.body?.arguments ?? {});
      if (!parsed.success) {
        res.status(400).json({ ok: false, error: "Invalid tool arguments." });
        return;
      }
      try {
        const profile = await services.getInstagramProfile(parsed.data);
        res.json({ ok: true, readOnly: true, profile });
      } catch (error) {
        res.status(502).json({ ok: false, error: safeErrorMessage(error) });
      }
    },
  );

  app.post(
    "/api/instagram/media/read",
    requireDashboardPassword,
    async (req, res) => {
      const parsed = instagramReadArgumentsSchema.safeParse(req.body?.arguments ?? {});
      if (!parsed.success) {
        res.status(400).json({ ok: false, error: "Invalid tool arguments." });
        return;
      }
      try {
        const media = await services.getInstagramRecentMedia(parsed.data);
        res.json({ ok: true, readOnly: true, media });
      } catch (error) {
        res.status(502).json({ ok: false, error: safeErrorMessage(error) });
      }
    },
  );

  app.get(
    "/api/instagram/overview",
    requireDashboardPassword,
    async (_req, res) => {
      try {
        const overview = await services.getInstagramOverview({}, {});
        res.json({ ok: true, readOnly: true, overview });
      } catch (error) {
        res.status(502).json({ ok: false, error: safeErrorMessage(error) });
      }
    },
  );

  app.get(
    "/api/instagram/analytics",
    requireDashboardPassword,
    async (_req, res) => {
      try {
        const overview = await services.getInstagramOverview({}, {});
        const data = overview as { profile?: unknown; media?: { data?: unknown } };
        if (!data?.profile || !Array.isArray(data.media?.data)) {
          res.status(502).json({ ok: false, error: "Instagram overview did not contain a profile and media collection." });
          return;
        }
        const analytics = buildInstagramAnalytics(data.profile, data.media.data);
        res.json({ ok: true, readOnly: true, analytics });
      } catch (error) {
        res.status(502).json({ ok: false, error: safeErrorMessage(error) });
      }
    },
  );

  app.get(
    "/api/instagram/performance-comparison",
    requireDashboardPassword,
    async (_req, res) => {
      try {
        const overview = await services.getInstagramOverview({}, {});
        const data = overview as { profile?: unknown; media?: { data?: unknown } };
        if (!data?.profile || !Array.isArray(data.media?.data)) {
          res.status(502).json({ ok: false, error: "Instagram overview did not contain a profile and media collection." });
          return;
        }
        const comparison = buildInstagramPerformanceComparison(data.media.data);
        res.json({ ok: true, readOnly: true, comparison });
      } catch (error) {
        res.status(502).json({ ok: false, error: safeErrorMessage(error) });
      }
    },
  );

  app.get(
    "/api/instagram/snapshots",
    requireDashboardPassword,
    async (_req, res) => {
      try {
        const history = compareWeeklySnapshots(await snapshotStore.list());
        res.json({ ok: true, readOnly: true, history });
      } catch (error) {
        res.status(500).json({ ok: false, error: safeErrorMessage(error) });
      }
    },
  );

  app.post(
    "/api/instagram/snapshots/capture",
    requireDashboardPassword,
    async (_req, res) => {
      try {
        const overview = await services.getInstagramOverview({}, {});
        const data = overview as { profile?: unknown; media?: { data?: unknown } };
        if (!data?.profile || !Array.isArray(data.media?.data)) {
          res.status(502).json({ ok: false, error: "Instagram overview did not contain a profile and media collection." });
          return;
        }
        const analytics = buildInstagramAnalytics(data.profile, data.media.data);
        const comparison = buildInstagramPerformanceComparison(data.media.data);
        const saved = await snapshotStore.save(createWeeklySnapshot(analytics, comparison));
        res.status(saved.created ? 201 : 200).json({
          ok: true, readOnly: true, created: saved.created,
          message: saved.created ? "Weekly snapshot saved." : "A snapshot already exists for this ISO week.",
          snapshot: saved.snapshot,
        });
      } catch (error) {
        res.status(500).json({ ok: false, error: safeErrorMessage(error) });
      }
    },
  );

  app.get(
    "/api/instagram/recommendations",
    requireDashboardPassword,
    async (req, res) => {
      const marketValue = req.query.market ?? "PT";
      if (marketValue !== "PT" && marketValue !== "BR") {
        res.status(400).json({ ok: false, error: "Market must be PT or BR." });
        return;
      }
      try {
        const overview = await services.getInstagramOverview({}, {});
        const data = overview as { profile?: unknown; media?: { data?: unknown } };
        if (!data?.profile || !Array.isArray(data.media?.data)) {
          res.status(502).json({ ok: false, error: "Instagram overview did not contain a profile and media collection." });
          return;
        }
        const analytics = buildInstagramAnalytics(data.profile, data.media.data);
        const recommendations = buildInstagramContentRecommendations(analytics, marketValue as ContentMarket);
        res.json({ ok: true, readOnly: true, recommendations });
      } catch (error) {
        res.status(502).json({ ok: false, error: safeErrorMessage(error) });
      }
    },
  );

  app.post("/api/drafts/validate", requireDashboardPassword, (req, res) => {
    const parsed = draftSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        errors: parsed.error.flatten(),
      });
      return;
    }

    res.json({
      ok: true,
      status: "draft_validated",
      message: "Draft validated. No Instagram action was executed.",
      draft: parsed.data,
    });
  });

  // Human-reviewed local queue. This feature never calls Instagram like/comment tools.
  const engagementInputSchema = z.object({
    username: z.string().trim().min(1).max(30).regex(/^[A-Za-z0-9._@]+$/),
    postUrl: z.string().url().refine((value) => {
      try {
        const url = new URL(value);
        return (url.hostname === "instagram.com" || url.hostname === "www.instagram.com")
          && /^\/(p|reel|tv)\/[A-Za-z0-9_-]+\/?$/.test(url.pathname);
      } catch { return false; }
    }, "Provide a valid Instagram post, reel or video URL."),
    note: z.string().max(500).optional(),
  });
  const engagementStatusSchema = z.enum(["pending", "reviewed", "liked", "skipped"]);



  app.post("/api/instagram/engagement/safari/open", requireDashboardPassword, async (_req, res) => {
    try {
      await openInstagramInSafari();
      res.json({ ok: true, message: "Safari opened. Browse Instagram and add post URLs to the local review queue." });
    } catch (error) {
      res.status(400).json({ ok: false, error: safeErrorMessage(error) });
    }
  });

  app.post("/api/instagram/engagement/safari/discover", requireDashboardPassword, async (req, res) => {
    const maxItems = z.number().int().min(1).max(50).default(25).safeParse(req.body?.maxItems ?? 25);
    if (!maxItems.success) {
      res.status(400).json({ ok: false, error: "maxItems must be between 1 and 50." });
      return;
    }
    try {
      const posts = await discoverVisibleInstagramPosts(maxItems.data);
      const scoredPosts = posts.map((post) => ({
        ...post,
        relevance: scoreBakePriceRelevance(post.caption, post.username),
      }));
      const eligible = scoredPosts; // A IA avalia todos os posts visíveis; a heurística é contexto, não um bloqueio.
      let ai: Awaited<ReturnType<typeof classifyInstagramCandidates>> = {
        configured: process.env.OPENCODE_AI_ENABLED === "true",
        model: process.env.OPENCODE_MODEL || DEFAULT_OPENCODE_MODEL,
        results: [],
      };
      if (process.env.OPENCODE_AI_ENABLED === "true" && eligible.length > 0) {
        console.info(`[BakePrice] A classificar ${eligible.length} publicações com OpenCode (${ai.model}).`);
        ai = await classifyInstagramCandidates(eligible, {
          enabled: true,
          model: process.env.OPENCODE_MODEL || DEFAULT_OPENCODE_MODEL,
          command: process.env.OPENCODE_CLI || "opencode",
        });
      }
      const aiByUrl = new Map(ai.results.map((result) => [result.postUrl, result]));
      const existingQueueUrls = new Set(engagementStore.list().map((item) => item.postUrl));
      let autoQueued = 0;
      let alreadyQueued = 0;
      for (const result of ai.results.filter((item) => item.label === "relevant")) {
        if (existingQueueUrls.has(result.postUrl)) {
          alreadyQueued += 1;
          continue;
        }
        const candidate = scoredPosts.find((post) => post.postUrl === result.postUrl);
        if (!candidate) continue;
        engagementStore.add({
          username: candidate.username,
          postUrl: candidate.postUrl,
          note: `Adicionada automaticamente pela IA: relevant ${result.score}/100, confiança ${result.confidence}/100. ${result.reason}`,
        });
        existingQueueUrls.add(result.postUrl);
        autoQueued += 1;
      }
      if (autoQueued > 0 || alreadyQueued > 0) {
        console.info("[BakePrice] Fila automática: publicações relevantes adicionadas.", { autoQueued, alreadyQueued });
      }
      res.json({
        ok: true,
        readOnly: true,
        localOnly: !ai.configured,
        classificationProvider: ai.configured ? "OpenCode Console" : null,
        dataSentToCloud: ai.configured && ai.results.length > 0,
        classification: ai.configured ? "ai_enabled" : "not_configured",
        ai: { configured: ai.configured, model: ai.model, classified: ai.results.length, eligible: eligible.length, autoQueued, alreadyQueued },
        posts: scoredPosts.map((post) => ({
          ...post,
          aiClassification: aiByUrl.get(post.postUrl) ?? null,
          aiStatus: aiByUrl.has(post.postUrl) ? "classified" : ai.configured ? "not_classified" : "ai_disabled",
        })),
        message: "Only links currently visible in Safari were inspected. AI-relevant posts are automatically added to the local review queue; maybe and irrelevant posts are not added.",
      });
    } catch (error) {
      console.error("[BakePrice] Erro na descoberta/classificação Safari:", error);
      res.status(502).json({ ok: false, error: safeErrorMessage(error) });
    }
  });

  app.get("/api/instagram/engagement/queue", requireDashboardPassword, (req, res) => {
    const status = req.query.status;
    if (status !== undefined && !engagementStatusSchema.safeParse(status).success) {
      res.status(400).json({ ok: false, error: "Invalid queue status." });
      return;
    }
    res.json({ ok: true, localOnly: true, items: engagementStore.list(status as EngagementStatus | undefined) });
  });

  app.post("/api/instagram/engagement/queue", requireDashboardPassword, (req, res) => {
    const parsed = engagementInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: parsed.error.flatten() });
      return;
    }
    try {
      const item = engagementStore.add(parsed.data);
      res.status(201).json({ ok: true, localOnly: true, item });
    } catch (error) {
      res.status(500).json({ ok: false, error: safeErrorMessage(error) });
    }
  });

  app.patch("/api/instagram/engagement/queue/:id", requireDashboardPassword, (req, res) => {
    const parsed = engagementStatusSchema.safeParse(req.body?.status);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: "Invalid queue status." });
      return;
    }
    const itemId = req.params.id;
    const item = engagementStore.updateStatus(typeof itemId === "string" ? itemId : itemId[0] ?? "", parsed.data);
    if (!item) {
      res.status(404).json({ ok: false, error: "Queue item not found." });
      return;
    }
    res.json({ ok: true, localOnly: true, item });
  });

  app.use(createEditorialRouter(services, dashboardPassword, editorialStore));

  return app;
}
