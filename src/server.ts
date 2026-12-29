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
import { createSqliteInstagramEngagementStore } from "./instagram-engagement.js";

const port = Number(process.env.PORT ?? 3000);

const editorialStore = createSqliteEditorialStore(process.env.BAKEPRICE_DATABASE_PATH ?? "data/bakeprice-editorial.sqlite");
const engagementStore = createSqliteInstagramEngagementStore(process.env.BAKEPRICE_ENGAGEMENT_DATABASE_PATH ?? "data/bakeprice-engagement.sqlite");
editorialStore.saveCampaign({
  id: "bakeprice-comeback-pt-2026-12",
  market: "PT",
  channel: "feed",
  format: "single_image",
  caption: [
    "O BakePrice está de volta. E os teus lucros também. 💗",
    "",
    "Saber quanto custa produzir é o primeiro passo para definir preços com confiança.",
    "Com o BakePrice, cria fichas técnicas, calcula custos e margens e acompanha a rentabilidade de cada produto.",
    "",
    "Menos contas à mão. Mais clareza para fazer crescer o teu negócio.",
    "",
    "Conhece o BakePrice em bakeprice.com",
    "",
    "#BakePrice #Pastelaria #Confeitaria #GestãoDeCustos #Precificação #Empreendedorismo #NegócioDePastelaria",
  ].join("\n"),
  imagePath: "data/instagram/comeback/bakeprice-comeback-instagram.jpg",
  imageUrl: "https://raw.githubusercontent.com/diogo10/bakeprice-social/main/data/instagram/comeback/bakeprice-comeback-instagram.jpg",
});

const app = createApp({
  getInstagramConnectionDiagnostics,
  getInstagramSessionStatus,
  listInstagramTools,
  getInstagramReadToolSchemas,
  getInstagramProfile,
  getInstagramRecentMedia,
  getInstagramOverview,
}, undefined, undefined, editorialStore, engagementStore);

app.listen(port, () => {
  console.log(`BakePrice Social listening on http://localhost:${port}`);
});
