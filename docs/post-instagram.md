# `npm run post:instagram`

Este é o comando base do publicador. Para iniciar o mesmo fluxo através do ponto de entrada recomendado para campanhas, usa [`npm run campaign`](campaign.md).

Publica a campanha Instagram configurada no publicador CLI.

- Executa `scripts/post-instagram.ts`.
- Valida a conta Composio ativa e confirma que o perfil autenticado corresponde a `BAKEPRICE_INSTAGRAM_USERNAME` (por omissão, `bakepriceofficial`).
- Descobre e valida os schemas live necessários para perfil, criação do content container e publicação.
- Mostra a imagem e a legenda antes de pedir confirmação literal: `PUBLICAR`.
- Só depois da confirmação cria o content container e executa a publicação.
- Regista o estado e os metadados devolvidos em SQLite, impedindo repetir uma campanha já marcada como publicada.
- Acrescenta logs estruturados a `logs/instagram-publish.jsonl`. O caminho pode ser alterado com `BAKEPRICE_INSTAGRAM_LOG_PATH`; os logs locais são ignorados pelo Git.

**Atenção:** é uma operação remota de escrita. Confirma sempre conta, criativo e legenda. Se a resposta for ambígua, verifica primeiro o Instagram antes de voltar a executar, para evitar duplicados.

```bash
npm run post:instagram
```
