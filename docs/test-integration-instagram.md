# `npm run test:integration:instagram`

Testa a leitura do perfil Instagram autenticado e dos media recentes através da API local.

**Pré-requisito:** iniciar `npm run dev` noutro terminal e configurar as credenciais locais.

- Executa `scripts/test-instagram-profile-media-integration.ts`.
- Consulta os schemas e chama os endpoints read-only de perfil e media.
- Se os schemas exigirem argumentos, configura `INSTAGRAM_PROFILE_ARGUMENTS_JSON` e/ou `INSTAGRAM_MEDIA_ARGUMENTS_JSON` no `.env`.
- Não imprime o conteúdo do perfil/media e não cria, edita, elimina ou publica conteúdo.

```bash
npm run test:integration:instagram
```
