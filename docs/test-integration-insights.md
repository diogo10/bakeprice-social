# `npm run test:integration:insights`

Testa a comparação de desempenho do Instagram e o histórico semanal agregado.

**Pré-requisito:** servidor local ativo com `npm run dev`.

- Executa `scripts/test-instagram-insights-integration.ts`.
- Valida comparação de interações por formato/tema e operações de captura/leitura de snapshots semanais.
- Os snapshots guardam agregados, não legendas, URLs, IDs de media ou credenciais.
- Pode criar dados locais de snapshot; não cria nem publica conteúdo Instagram.

```bash
npm run test:integration:insights
```
