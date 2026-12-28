# `npm test`

Executa a suite de testes automatizados.

- Usa o test runner nativo do Node.js com `node --import tsx --test test/*.test.ts`.
- Executa os testes unitários/API encontrados em `test/`.
- Os testes descritos no projeto usam mocks para o serviço Composio; não publicam no Instagram nem precisam de credenciais live.

**Quando usar:** validar alterações localmente.

```bash
npm test
```
