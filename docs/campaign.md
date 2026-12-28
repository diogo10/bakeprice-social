# `npm run campaign`

Inicia localmente o fluxo completo de revisão e publicação da campanha Instagram atualmente configurada.

```bash
npm run campaign
```

O comando é um atalho para o mesmo fluxo protegido de `npm run post:instagram`; não inicia um servidor permanente e não requer Telegram, webhook, Render ou Vercel.

## O que acontece

1. Carrega as variáveis locais de `.env`.
2. Regista o início da execução nos logs locais.
3. Carrega ou guarda a campanha configurada na base SQLite.
4. Verifica a ligação Composio e confirma o perfil Instagram esperado.
5. Descobre e valida os schemas das ferramentas necessárias.
6. Apresenta a imagem e a legenda para revisão no terminal.
7. Só prossegue se escreveres exatamente `PUBLICAR`.
8. Publica através da Composio e regista o resultado em SQLite e JSONL.

Qualquer outra resposta cancela a execução sem publicar.

## Limitação atual

Este comando ainda utiliza a campanha, imagem e legenda já configuradas em `scripts/post-instagram.ts`. **Não gera ainda automaticamente novos temas, textos ou imagens com IA.** A geração automática é uma etapa futura e deverá ser integrada sem remover a confirmação humana.

O computador precisa de estar ligado apenas enquanto o comando está a decorrer. Depois de terminar, não fica nenhum processo BakePrice Social em execução. A publicação continua a exigir ligação à Internet e credenciais Composio válidas.

## Segurança

- Nunca partilhes nem comites o ficheiro `.env`.
- Confirma conta, imagem e legenda antes de escrever `PUBLICAR`.
- Se a resposta da publicação for ambígua, verifica primeiro o Instagram e a base SQLite antes de repetir, para evitar duplicados.
- O comando não agenda publicações futuras nem publica automaticamente em segundo plano.

Para o fluxo detalhado, consulta [`npm run post:instagram`](post-instagram.md).
