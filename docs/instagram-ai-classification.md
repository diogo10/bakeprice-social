# Classificação por IA das publicações descobertas no Safari

## Configuração opcional

A classificação por IA usa a API OpenAI no backend local. No ficheiro `.env`, configura:

```dotenv
OPENAI_API_KEY=...
OPENAI_MODEL=gpt-4o-mini
```

A chave permanece no processo Node.js e nunca é enviada ao browser. Não a coloques no Git, no dashboard ou em mensagens. Sem a chave, a descoberta continua a funcionar apenas com a pontuação heurística.

## Fluxo

1. A descoberta recolhe apenas os links e texto já visíveis no Safari.
2. A heurística local calcula a relevância inicial.
3. Só candidatos com pontuação mínima de 15 e sem sinais negativos são enviados para classificação por IA.
4. Os candidatos são enviados em lote, até 25 por chamada.
5. A IA devolve uma classe (`relevant`, `maybe`, `irrelevant`), pontuação, confiança, motivo curto e ação sugerida (`review` ou `skip`).
6. O dashboard apresenta a avaliação. O utilizador continua a decidir manualmente se adiciona uma publicação à fila.

A classificação não adiciona automaticamente itens à fila nem executa likes, comentários, follows ou qualquer ação no Instagram.

## Dados enviados ao fornecedor

São enviados apenas username, legenda (até 1.000 caracteres) e URL da publicação para associar a resposta ao resultado. Não são enviados cookies, tokens, mensagens, dados da conta ou dados de autenticação. Ao ativar `OPENAI_API_KEY`, estes dados textuais são processados pela API OpenAI; considera esta transferência antes de ativar a funcionalidade.

## Limites e custos

- A chamada é opcional e só acontece quando existe chave configurada e candidatos elegíveis.
- O limite é de 25 candidatos por execução.
- O modelo predefinido é `gpt-4o-mini`, configurável por `OPENAI_MODEL`.
- O custo depende do modelo e do volume de texto; a aplicação não faz chamadas contínuas nem em background.
- A classificação é uma sugestão probabilística, não uma decisão definitiva. Legendas curtas, usernames ambíguos e contexto incompleto podem reduzir a confiança.
- Erros do fornecedor (por exemplo, chave inválida, quota ou indisponibilidade) são apresentados como erro da descoberta; não são convertidos em classificação negativa.

## Validação

```bash
npm run typecheck
npm test
```
