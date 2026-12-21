import "dotenv/config";
import express from "express";
import helmet from "helmet";
import { z } from "zod";
import { listInstagramTools } from "./composio.js";

const app = express();
const port = Number(process.env.PORT ?? 3000);

app.use(helmet());
app.use(express.json({ limit: "1mb" }));
app.use(express.static("public"));

function requireDashboardPassword(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
) {
  const expected = process.env.DASHBOARD_PASSWORD;
  if (!expected) {
    res.status(503).json({ error: "Set DASHBOARD_PASSWORD before exposing this dashboard." });
    return;
  }
  const supplied = req.header("x-dashboard-password");
  if (!supplied || supplied !== expected) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "bakeprice-social", version: "0.1.0" });
});

app.get("/api/instagram/tools", requireDashboardPassword, async (_req, res) => {
  try {
    const tools = await listInstagramTools();
    res.json({ ok: true, tools });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown Composio error";
    res.status(502).json({ ok: false, error: message });
  }
});

const draftSchema = z.object({
  caption: z.string().min(1).max(2200),
  mediaUrl: z.string().url(),
  market: z.enum(["PT", "BR"]),
  format: z.enum(["image", "carousel"]).default("image"),
});

app.post("/api/drafts/validate", requireDashboardPassword, (req, res) => {
  const parsed = draftSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, errors: parsed.error.flatten() });
    return;
  }
  res.json({
    ok: true,
    status: "draft_validated",
    message: "Draft validated. No Instagram action was executed.",
    draft: parsed.data,
  });
});

app.listen(port, () => {
  console.log(`BakePrice Social listening on http://localhost:${port}`);
});
