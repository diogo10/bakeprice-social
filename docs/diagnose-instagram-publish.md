# `npm run diagnose:instagram-publish`

Executa o diagnóstico da integração de publicação Instagram sem publicar conteúdo.

- Executa `scripts/diagnose-instagram-publish.ts`.
- Verifica a conta conectada e pesquisa as ferramentas/schemas relevantes.
- Guarda o output detalhado em `logs/instagram-publish-diagnostic.log`; o caminho pode ser personalizado com `BAKEPRICE_DIAGNOSTIC_LOG_PATH`.
- É um diagnóstico read-only: não cria content containers nem publica media.

**Quando usar:** investigar problemas de descoberta de schemas ou configuração Composio antes de tentar publicar.

```bash
npm run diagnose:instagram-publish
```
