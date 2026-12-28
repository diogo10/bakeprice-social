# `npm run test:integration:overview`

Testa o endpoint autenticado de visão geral do Instagram.

**Pré-requisito:** servidor local ativo com `npm run dev`.

- Executa `scripts/test-instagram-overview-integration.ts`.
- Usa a password do dashboard para chamar `GET /api/instagram/overview`.
- Verifica a estrutura read-only do perfil e da coleção de media.
- Não publica, edita ou elimina conteúdo.

```bash
npm run test:integration:overview
```
