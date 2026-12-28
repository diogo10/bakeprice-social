# `npm run test:integration:analytics`

Testa o endpoint autenticado de analytics Instagram.

**Pré-requisito:** servidor local ativo com `npm run dev`.

- Executa `scripts/test-instagram-analytics-integration.ts`.
- Verifica totais, médias por publicação, estimativa de engagement, cobertura de métricas, tipos de media e publicações de topo, conforme os dados disponibilizados pela API.
- É uma análise read-only dos media recentes; a taxa de engagement é estimada e não equivale a Instagram Insights.
- Não publica, edita ou elimina conteúdo.

```bash
npm run test:integration:analytics
```
