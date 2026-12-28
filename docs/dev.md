# `npm run dev`

Inicia o servidor Express em modo de desenvolvimento através do `tsx watch`.

- Executa `src/server.ts`.
- Recarrega o processo quando os ficheiros TypeScript observados mudam.
- Por omissão, o dashboard/API fica disponível em `http://localhost:3000` (ou na porta definida por `PORT`).
- Mantém este processo aberto enquanto utilizas o dashboard ou os testes de integração que chamam a API local.

**Quando usar:** desenvolvimento local e como pré-requisito para testes de integração HTTP.

**Não faz:** não publica conteúdo no Instagram por si só.

```bash
npm run dev
```
