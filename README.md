
## Documentação dos comandos

Cada comando definido em `package.json` tem uma página própria em `docs/`, com a sua finalidade, pré-requisitos, efeitos e forma de execução.

### Desenvolvimento e validação

- [`npm run dev`](docs/dev.md) — inicia o servidor local em modo de desenvolvimento.
- [`npm run build`](docs/build.md) — compila o TypeScript para execução.
- [`npm start`](docs/start.md) — inicia o servidor compilado.
- [`npm run typecheck`](docs/typecheck.md) — verifica os tipos sem gerar ficheiros.
- [`npm test`](docs/test.md) — executa a suite de testes automatizados.

### Integração Composio e Instagram

- [`npm run test:integration`](docs/test-integration.md) — verifica a ligação Composio e a descoberta de ferramentas.
- [`npm run test:integration:schemas`](docs/test-integration-schemas.md) — testa o endpoint de schemas read-only.
- [`npm run test:integration:instagram`](docs/test-integration-instagram.md) — testa a leitura do perfil e dos media recentes.
- [`npm run test:integration:overview`](docs/test-integration-overview.md) — testa a visão geral autenticada do Instagram.
- [`npm run test:integration:analytics`](docs/test-integration-analytics.md) — testa os analytics agregados dos media recentes.
- [`npm run test:integration:recommendations`](docs/test-integration-recommendations.md) — testa recomendações de conteúdo para PT/BR.
- [`npm run test:integration:insights`](docs/test-integration-insights.md) — testa comparação de desempenho e snapshots semanais.

### Planeamento editorial

- [`npm run test:integration:editorial`](docs/test-integration-editorial.md) — testa o planeamento editorial semanal.
- [`npm run test:integration:editorial-sqlite`](docs/test-integration-editorial-sqlite.md) — testa a persistência e gestão de rascunhos em SQLite.
- [`npm run test:integration:editorial-markets`](docs/test-integration-editorial-markets.md) — testa o fluxo bilingue para Portugal e Brasil.

### Publicação e diagnóstico

- [`npm run post:instagram`](docs/post-instagram.md) — publica a campanha Instagram após confirmação explícita.
- [`npm run diagnose:instagram-publish`](docs/diagnose-instagram-publish.md) — diagnostica a integração sem publicar.

> Os testes de integração que chamam a API local requerem normalmente o servidor iniciado com `npm run dev`. Consulta cada documento para conhecer os pré-requisitos e saber se o comando altera dados locais ou executa operações remotas.

# BakePrice Social

Private content-planning and Instagram publishing workspace for BakePrice.

## Current status

Version 0.1.1 is an integration scaffold:
- Express + TypeScript backend.
- Minimal Portuguese content-draft interface.
- Draft validation endpoint.
- Composio TypeScript SDK integration.
- Read-only Instagram connection and session diagnostics.
- Instagram publishing is available only through the explicit-confirmation CLI command; it is **not enabled through the HTTP API**.

The comeback campaign is seeded into `data/bakeprice-editorial.sqlite` on server startup. The database is the source of truth for campaign metadata and publication state; the approved JPEG remains versioned under `data/instagram/comeback/`.

## Requirements

- Node.js 22.22.3+
- A Composio project API key with session management and session tool-execution permissions
- A Composio user ID that owns the Instagram connected account
- The connected-account ID for the Instagram connection

## Local setup

```bash
npm install
cp .env.example .env
```

Set the values in `.env` locally:

- `COMPOSIO_API_KEY`: a rotated Composio project key. Never commit it.
- `COMPOSIO_USER_ID`: exact owner user ID shown in Composio for the connection.
- `COMPOSIO_CONNECTED_ACCOUNT_ID`: the `ca_...` ID shown in Connected Accounts.
- `COMPOSIO_AUTH_CONFIG_ID`: optional `ac_...` ID. Set only after verifying Tool Router compatibility.
- `DASHBOARD_PASSWORD`: a long, unique password for the private dashboard.
- `PORT`: optional, defaults to 3000.
- `BAKEPRICE_DATABASE_PATH`: optional SQLite path; defaults to `data/bakeprice-editorial.sqlite`.

Never commit `.env` or paste secrets into chat, issues, or source files.

Run the unit tests:

```bash
npm test
```

The tests use Node's built-in test runner and mock the Composio service, so they do not publish to Instagram or require live credentials.

Run the live, read-only Composio integration checks:

```bash
npm run test:integration
```

Run the live integration test for the authenticated schema endpoint (start `npm run dev` in another terminal first):

```bash
npm run test:integration:schemas
```

This command calls `GET /api/instagram/read-tools/schemas` on `http://localhost:3000` by default, using `DASHBOARD_PASSWORD` from the local `.env`. Set `BAKEPRICE_API_URL` if the server runs at another URL. It verifies authentication, the read-only response marker, both expected tool slugs, and that each has an input schema. It performs schema discovery only; it does not read Instagram profile/media data or publish anything.

Run the live read-only Instagram profile and recent-media integration test (start `npm run dev` in another terminal first):

```bash
npm run test:integration:instagram
```

This test first retrieves the live input schemas, then calls only the authenticated `/api/instagram/profile/read` and `/api/instagram/media/read` endpoints. It uses empty argument objects when the schemas have no required fields. If Composio reports required fields, set `INSTAGRAM_PROFILE_ARGUMENTS_JSON` and/or `INSTAGRAM_MEDIA_ARGUMENTS_JSON` in the local `.env` to JSON objects matching those schemas. It checks successful read-only responses but deliberately does not print profile or media contents. It never creates, edits, deletes, or publishes Instagram content.

This command requires the local `.env` values `COMPOSIO_API_KEY`, `COMPOSIO_USER_ID`, and `COMPOSIO_CONNECTED_ACCOUNT_ID`. It checks that the connected account exists and is active, that the Composio session can see the Instagram connection, that the session account matches the configured account when the SDK returns its ID, and that Instagram tools can be discovered.

The integration check makes read-only Composio API requests (account lookup, session/toolkit inspection, and tool discovery). It does not execute Instagram tools, create media containers, or publish posts. A failed check exits with code 1.

Run the live Instagram analytics integration test (start `npm run dev` in another terminal first):

```bash
npm run test:integration:analytics
```

This calls the protected `GET /api/instagram/analytics` endpoint. The read-only overview now explicitly requests the Graph API media fields `like_count` and `comments_count` (along with ID, caption, media type, permalink and timestamp), plus profile fields `username`, `followers_count` and `media_count`. The analytics endpoint derives totals, per-post averages, estimated engagement rate, metrics coverage, media-type counts and top posts from those returned values. It prints aggregate pass/fail information, not profile or post contents. It does not publish, edit, or delete content. The engagement rate is an estimate based on available likes/comments and the current follower count; it is not Instagram Insights and is limited to the recent media returned by the API. If the live Composio action requires different arguments, set `INSTAGRAM_PROFILE_ARGUMENTS_JSON` and/or `INSTAGRAM_MEDIA_ARGUMENTS_JSON` in `.env` to objects matching the live schemas; these override the default field requests. The integration test reports when the API returns no interaction counts rather than treating missing values as zero.

The dashboard's **Gerar análise de desempenho** action displays the same read-only analytics.

Generate market-specific, data-informed content ideas from recent Instagram analytics (start `npm run dev` in another terminal first):

```bash
npm run test:integration:recommendations
```

This calls the protected `GET /api/instagram/recommendations?market=PT` endpoint. Set `BAKEPRICE_CONTENT_MARKET=BR` in the local `.env` to test Brazilian Portuguese. The endpoint reads the authenticated profile and recent media, calculates the same recent-media analytics, and returns four practical ideas with hooks, formats, rationale, calls to action, a testing plan, and disclosed limitations. Recommendations are heuristic, not predictions; they do not publish or modify Instagram content. The dashboard includes a market selector and a **Gerar recomendações de conteúdo** action. Unit tests cover the recommendation rules, market localization, small samples, and missing metrics.

Generate market-specific, data-informed content ideas from recent Instagram analytics (start `npm run dev` in another terminal first):

```bash
npm run test:integration:recommendations
```

This calls the protected `GET /api/instagram/recommendations?market=PT` endpoint. Set `BAKEPRICE_CONTENT_MARKET=BR` in the local `.env` to test Brazilian Portuguese. The endpoint reads the authenticated profile and recent media, calculates the same recent-media analytics, and returns four practical ideas with hooks, formats, rationale, calls to action, a testing plan, and disclosed limitations. Recommendations are heuristic, not predictions; they do not publish or modify Instagram content. The dashboard includes a market selector and a **Gerar recomendações de conteúdo** action. Unit tests cover the recommendation rules, market localization, small samples, and missing metrics.

Run the authenticated dashboard overview integration test (start `npm run dev` in another terminal first):

```bash
npm run test:integration:overview
```

This calls the protected `GET /api/instagram/overview` endpoint using `DASHBOARD_PASSWORD` from the local `.env`. The endpoint reads the profile, derives the Instagram user ID from that profile response, then reads recent media. The test verifies the read-only response shape and media collection without printing account or post contents. It does not publish, edit, or delete content.

The dashboard now includes an **Instagram — visão geral** panel. Enter the dashboard password in the password field and select **Atualizar dados do Instagram** to load the profile and recent media. Fields such as follower counts, captions, timestamps, media type, likes, and comments are displayed when the connected Instagram tools return them; unavailable fields remain omitted or shown as unavailable. Insights are not separately queried in this version.

### Publish the approved comeback campaign

The publisher reads the campaign caption, creative URL and publication status from SQLite. The creative URL is derived from the versioned JPEG at `data/instagram/comeback/bakeprice-comeback-instagram.jpg`; no `BAKEPRICE_INSTAGRAM_IMAGE_URL` variable is needed.

```bash
npm run post:instagram
```

The command verifies the active Composio Instagram account and current tool schemas, displays the exact campaign, and requires the literal confirmation `PUBLICAR`. After a successful publish it records the status, Instagram media ID, permalink and timestamp in SQLite. A campaign already marked as published is blocked from being sent again. This is a live write operation; run it only when the campaign is approved and ready.

Run in development:

```bash
npm run dev
```

Open http://localhost:3000.

Check the service:

```bash
curl http://localhost:3000/api/health
```

Authenticated, read-only diagnostics:

```bash
curl -H "x-dashboard-password: YOUR_PASSWORD" http://localhost:3000/api/instagram/connection
curl -H "x-dashboard-password: YOUR_PASSWORD" http://localhost:3000/api/instagram/session
curl -H "x-dashboard-password: YOUR_PASSWORD" http://localhost:3000/api/instagram/tools
curl -H "x-dashboard-password: YOUR_PASSWORD" http://localhost:3000/api/instagram/read-tools/schemas
# Read the authenticated Instagram profile (use arguments from the live schema)
curl -X POST -H "x-dashboard-password: YOUR_PASSWORD" -H "content-type: application/json" \
  -d '{"arguments":{}}' http://localhost:3000/api/instagram/profile/read

# Read recent Instagram media (use arguments from the live schema)
curl -X POST -H "x-dashboard-password: YOUR_PASSWORD" -H "content-type: application/json" \
  -d '{"arguments":{}}' http://localhost:3000/api/instagram/media/read
```

The connection endpoint returns only non-secret metadata. It never returns OAuth access tokens. The read-tools schema endpoint returns input schemas for the profile and recent-media read tools; it does not execute them. The profile and media POST endpoints execute only the fixed read-only tools `INSTAGRAM_GET_USER_INFO` and `INSTAGRAM_GET_IG_USER_MEDIA`. Pass the exact argument object required by the live schemas in the `arguments` property; the example empty objects work only if those schemas have no required inputs. These routes never accept arbitrary tool slugs and do not publish, edit, or delete content.

## Important: Composio user ownership

Composio sessions only see connections in the same project and under the same `user_id`. The current dashboard connection was created under a `pg-test-...` user (visible in Composio > Users). For an initial local verification, `COMPOSIO_USER_ID` must match that exact user ID.

For production, do not depend on a playground/test user. Use a stable application-owned ID (for example `bakeprice-social-prod`) and reconnect Instagram through a session created for that ID. A connected account's user ID cannot be changed after creation.

If a dashboard-created auth config is not visible to sessions, check its Tool Router setting. Composio documents that dashboard-created auth configs may need `is_enabled_for_tool_router=true`.

## Instagram integration safety

Use the current, non-deprecated Instagram tools. The dashboard labels alone are not sufficient to infer their argument names. Before enabling publishing, inspect the live input schemas for:

- `INSTAGRAM_POST_IG_USER_MEDIA`
- `INSTAGRAM_PUBLISH_IG_USER_MEDIA`
- `INSTAGRAM_CREATE_CAROUSEL_CONTAINER`

Publishing must remain approval-gated: create container, verify readiness, then publish only after explicit user approval. Do not expose a generic tool-execution route to the public internet.

## Deployment

Deploy only after local verification. Configure all environment variables in the hosting provider's secret manager. Do not expose the Composio API key to browser code. Use HTTPS, access control, and a strong dashboard password.


## Instagram performance comparison and weekly history

Run the live read-only integration test (start `npm run dev` in another terminal first):

```bash
npm run test:integration:insights
```

The authenticated `GET /api/instagram/performance-comparison` endpoint compares average interactions by media format and caption theme. Theme classification is keyword-based and the response discloses sample limitations.

Use `POST /api/instagram/snapshots/capture` to capture a weekly aggregate snapshot, and `GET /api/instagram/snapshots` to inspect history and week-over-week changes. Snapshots are stored locally in `data/instagram-weekly-snapshots.json`; this file is runtime data and must not be committed. Only aggregate counts and grouped averages are stored, not captions, media IDs, URLs, or account credentials. A second capture in the same ISO week returns the existing snapshot instead of creating a duplicate. The first snapshot establishes a baseline; week-over-week deltas become available after a second distinct week.

The integration test verifies the live comparison, authenticated capture, duplicate prevention, and history retrieval. It may read Instagram profile/media data but never creates, edits, deletes, or publishes Instagram content. Unit tests cover grouping, missing metrics, ISO week handling, persistence, deduplication, and comparison deltas.


## Weekly editorial calendar and draft generation

Start the local dashboard and choose Portugal or Brazil in **Planeador editorial semanal**. Optionally enter an ISO week such as `2026-W52`, then select **Gerar calendário e rascunhos**. The authenticated `GET /api/editorial/plan` endpoint reads the recent Instagram profile/media data, derives the existing recommendations, and creates a five-slot weekly plan: three feed posts and two Stories, ordered Monday to Saturday. Each slot includes a suggested theme, objective, hook, concept, CTA, and a complete localized caption draft with hashtags.

The planner is heuristic and reuses the market-specific recommendation rules; it is not an AI copywriter and does not infer reach or sales. Review all copy, dates and hashtags before use. Drafts are returned to the dashboard only; they are not persisted, scheduled, or published. The response explicitly marks `approved=false`, `approvalRequired=true`, and `publicationEnabled=false`. No Instagram write tool is called.

Run unit/API/dashboard tests:

```bash
npm test
npm run typecheck
```

Run the live read-only editorial integration check with the dashboard running:

```bash
npm run test:integration:editorial
```

It verifies the authenticated endpoint, five calendar slots, five draft captions, selected market, approval markers, and disabled publishing. It only reads the recent Instagram profile/media through the existing read-only overview service.


## Local SQLite editorial workflow

The editorial workspace stores drafts in a local SQLite database at `data/bakeprice-editorial.sqlite` by default. Override the location with `BAKEPRICE_DATABASE_PATH` in your local `.env`. The database, WAL and SHM files are ignored by Git and must never be committed. Back up the database file when the app is stopped (or use SQLite's online backup facilities); do not sync a live WAL database by copying only the main file.

SQLite is provided by Node's built-in `node:sqlite` module (Node 22.22.3+); no database server or external service is required. GitHub Actions should use an ephemeral in-memory or temporary database for automated tests and must not contain or upload your local database. The local database is not shared with GitHub Actions.

Workflow endpoints (all require `x-dashboard-password`):
- `POST /api/editorial/drafts` saves generated drafts; repeat submissions do not overwrite existing drafts.
- `GET /api/editorial/drafts?market=PT&week=2026-W52` lists drafts.
- `PUT /api/editorial/drafts/:id` edits a caption and records its previous/new value.
- `POST /api/editorial/drafts/:id/approve` records local approval only.
- `POST /api/editorial/drafts/:id/reject` records rejection and an optional note.
- `GET /api/editorial/drafts/:id/history` returns the audit/revision history.

Approval is not publication. No endpoint in this workflow publishes, schedules, edits or deletes Instagram content. Approved drafts are locked against further edits; a rejected draft can be edited, which returns it to draft status.

Run unit/API tests with `npm test`. For the live local workflow integration check, start `npm run dev` and run `npm run test:integration:editorial-sqlite`. It writes a small number of test drafts to the configured local database; use a dedicated test database path if you do not want those records in your working database.


### Bilingual editorial workflow (Portugal + Brazil)

Run the end-to-end local integration test with the dashboard server running:

```bash
npm run test:integration:editorial-markets
```

The test generates the five-slot calendar and localized caption drafts for both PT and BR, saves them to the configured SQLite database, verifies market-filter isolation, edits a caption, checks revision history, records approval and rejection, and confirms approved drafts remain locked with `publicationEnabled=false`. It uses unique integration IDs and calls only local editorial API routes. It never invokes Instagram write tools or publishes content. Test records remain in the local database; use a dedicated `BAKEPRICE_DATABASE_PATH` when you want a clean test database.

SQLite unit tests cover market isolation, duplicate-save idempotency, persistence across database reopen, revision history, approval locks, rejection/rework, and the invariant that approval never enables publication. They run as part of `npm test` and do not require Composio credentials.


### SQLite editorial management dashboard

The editorial planner now has a **Guardar os 5 rascunhos no SQLite** action and a separate draft library. After generating a plan, save its five localized drafts to the local database. The library filters by market and ISO week and supports opening a draft, editing its caption, reviewing the audit/revision history, and recording local approval or rejection. Approved drafts are locked; rejected drafts can be edited and returned to draft status. Every action remains local and does not call an Instagram write tool.

Run the expanded automated tests:

```bash
npm run typecheck
npm test
npm run test:integration:editorial-sqlite
npm run test:integration:editorial-markets
```

The unit/API suite now covers authentication, PT/BR isolation, idempotent saves, caption revision history, approval locks, rejection/rework, invalid ISO weeks and the invariant that approval never enables publication. The SQLite integration script exercises persistence through the running local server. Use a separate temporary database path for integration runs if you want to keep test drafts out of your working library.


## One-command Instagram publishing

The guarded CLI command is:

```bash
npm run post:instagram
```

Before running it, set `BAKEPRICE_INSTAGRAM_IMAGE_URL` in the local `.env` to a publicly accessible HTTPS URL for the final post creative. This is a one-time configuration value, not a per-post form. The command contains the initial PT-PT comeback caption and the expected account name defaults to `bakepriceofficial`.

The command:
- checks the configured Composio connected account is active and belongs to Instagram;
- verifies the authenticated profile username matches `BAKEPRICE_INSTAGRAM_USERNAME`;
- discovers the live schemas for the profile, image-container creation and publish tools;
- refuses to continue if required fields cannot be mapped safely;
- displays the exact image URL and caption, then requires typing `PUBLICAR`;
- creates one image container and publishes it only after confirmation;
- records a local fingerprint and returned media metadata in `data/instagram-published.json` to prevent accidental repeats.

It does not publish on startup or on a failed check. Keep `.env` and the local `data/instagram-published.json` private. A failed publish response may require checking the Instagram account before retrying; do not blindly rerun after an ambiguous network failure.

The website currently exposes a 48px logo asset, which is not suitable as a feed creative. Do not use it as the post image. Host the approved, correctly sized BakePrice creative on a public HTTPS URL and set that URL once in `.env`. The command's initial caption is Portuguese (Portugal); adapt it before using the command for a Brazil-specific post.
