import "dotenv/config";
import {
  getInstagramConnectionDiagnostics,
  getInstagramSessionStatus,
  listInstagramTools,
  getInstagramReadToolSchemas,
  getInstagramProfile,
  getInstagramRecentMedia,
} from "./composio.js";
import { createApp } from "./app.js";

const port = Number(process.env.PORT ?? 3000);

const app = createApp({
  getInstagramConnectionDiagnostics,
  getInstagramSessionStatus,
  listInstagramTools,
  getInstagramReadToolSchemas,
  getInstagramProfile,
  getInstagramRecentMedia,
});

app.listen(port, () => {
  console.log(`BakePrice Social listening on http://localhost:${port}`);
});
