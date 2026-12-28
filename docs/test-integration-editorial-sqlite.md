# `npm run test:integration:editorial-sqlite`

Testa o fluxo editorial persistido em SQLite através do servidor local.

**Pré-requisito:** servidor local ativo com `npm run dev`.

- Executa `scripts/test-editorial-sqlite-integration.ts`.
- Exercita gravação e leitura de rascunhos, edição, histórico e estados de aprovação/rejeição.
- Escreve registos de teste na base configurada por `BAKEPRICE_DATABASE_PATH`.
- Recomenda-se usar uma base de dados temporária para não misturar dados de teste com os rascunhos reais.
- Aprovação é local e não publica no Instagram.

```bash
npm run test:integration:editorial-sqlite
```
