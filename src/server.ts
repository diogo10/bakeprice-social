import "dotenv/config";
import {
  getInstagramConnectionDiagnostics,
  getInstagramSessionStatus,
  listInstagramTools,
  getInstagramReadToolSchemas,
  getInstagramProfile,
  getInstagramRecentMedia,
  getInstagramOverview,
} from "./composio.js";
import { createApp } from "./app.js";
import { createSqliteEditorialStore } from "./editorial-store.js";

const port = Number(process.env.PORT ?? 3000);

const editorialStore = createSqliteEditorialStore(process.env.BAKEPRICE_DATABASE_PATH ?? "data/bakeprice-editorial.sqlite");

const app = createApp({
  getInstagramConnectionDiagnostics,
  getInstagramSessionStatus,
  listInstagramTools,
  getInstagramReadToolSchemas,
  getInstagramProfile,
  getInstagramRecentMedia,
  getInstagramOverview,
}, undefined, undefined, editorialStore);

app.listen(port, () => {
  console.log(`BakePrice Social listening on http://localhost:${port}`);
});
