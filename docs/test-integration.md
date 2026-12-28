# `npm run test:integration`

Executa verificações de integração live da ligação Composio/Instagram.

- Executa `scripts/test-composio-integration.ts`.
- Verifica a configuração da conta conectada, sessão/toolkit e descoberta de ferramentas.
- Precisa das variáveis Composio no `.env` local.
- Faz chamadas de leitura/descoberta; não cria media nem publica conteúdo.

**Quando usar:** diagnosticar a ligação Composio depois de configurar ou alterar a conta.

```bash
npm run test:integration
```
