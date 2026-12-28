# `npm run test:integration:recommendations`

Testa a geração de recomendações editoriais com base nos dados recentes do Instagram.

**Pré-requisito:** servidor local ativo com `npm run dev`.

- Executa `scripts/test-instagram-recommendations-integration.ts`.
- Chama `GET /api/instagram/recommendations?market=PT`.
- Para testar português do Brasil, define `BAKEPRICE_CONTENT_MARKET=BR` no `.env`.
- Valida ideias, ganchos, formatos, justificação, CTA e plano de teste.
- As recomendações são heurísticas, não previsões; o teste não publica nem altera conteúdo.

```bash
npm run test:integration:recommendations
```
