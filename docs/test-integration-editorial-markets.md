# `npm run test:integration:editorial-markets`

Testa o fluxo editorial bilingue para Portugal (PT) e Brasil (BR).

**Pré-requisito:** servidor local ativo com `npm run dev`.

- Executa `scripts/test-editorial-markets-integration.ts`.
- Gera e valida planos/rascunhos para os dois mercados.
- Verifica isolamento por mercado, edição, histórico de revisões, aprovação e rejeição.
- Cria registos de teste na base SQLite configurada; usa uma base temporária se necessário.
- Não chama ferramentas de escrita Instagram nem publica conteúdo.

```bash
npm run test:integration:editorial-markets
```
