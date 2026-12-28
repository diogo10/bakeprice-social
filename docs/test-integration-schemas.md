# `npm run test:integration:schemas`

Testa o endpoint autenticado de descoberta de schemas Instagram.

**Pré-requisito:** iniciar `npm run dev` noutro terminal.

- Executa `scripts/test-instagram-schema-endpoint.ts`.
- Por omissão chama `GET /api/instagram/read-tools/schemas` em `http://localhost:3000`.
- Usa `DASHBOARD_PASSWORD` e permite alterar a base URL com `BAKEPRICE_API_URL`.
- Confirma autenticação, marcador read-only, slugs esperados e presença de input schemas.
- Apenas descobre schemas; não lê perfil/media nem publica.

```bash
npm run test:integration:schemas
```
