# `npm run typecheck`

Verifica os tipos TypeScript sem gerar ficheiros compilados.

- Executa `tsc --noEmit`.
- Deteta incompatibilidades de tipos e erros de compilação TypeScript.
- Não inicia o servidor nem contacta o Instagram.

**Quando usar:** depois de alterações ao código e antes de abrir/ integrar um pull request.

```bash
npm run typecheck
```
