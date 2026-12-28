# `npm run test:integration:editorial`

Testa o endpoint de planeamento editorial semanal.

**Pré-requisito:** servidor local ativo com `npm run dev`.

- Executa `scripts/test-editorial-integration.ts`.
- Verifica os cinco slots semanais, rascunhos localizados, mercado selecionado e marcadores de aprovação/publicação desativada.
- Lê dados recentes do Instagram através do serviço read-only.
- Não publica conteúdo.

```bash
npm run test:integration:editorial
```
