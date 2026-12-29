# Classificação por IA das publicações descobertas no Safari

## Configuração opcional

A classificação usa o OpenCode CLI instalado no Mac e a conta OpenCode Console já autenticada. Não é necessária uma API key adicional no BakePrice. O repositório inclui também `opencode.jsonc` para selecionar Nemotron como modelo predefinido ao abrir o OpenCode neste projeto.

1. Abre o OpenCode no terminal e executa `/connect`.
2. Escolhe **OpenCode** e autentica-te na tua conta OpenCode Console.
3. Executa `/models` e confirma que **Nemotron 3.5 Lightning Free** está disponível.
4. No ficheiro local `.env`, ativa a classificação:

```dotenv
OPENCODE_AI_ENABLED=true
OPENCODE_MODEL=opencode/nemotron-3.5-lightning-free
OPENCODE_CLI=opencode
```

O identificador segue o formato `provider/model` documentado pelo OpenCode. O modelo gratuito pode estar disponível por tempo limitado. Se o executável não estiver no PATH do processo Node.js, define `OPENCODE_CLI` para o caminho absoluto do binário.

Sem `OPENCODE_AI_ENABLED=true`, a descoberta usa apenas a pontuação heurística local. O BakePrice invoca `opencode run --format json` sem abrir a interface interativa, escolhe explicitamente o modelo configurado e usa o agente `plan`. A execução é feita a partir de uma pasta temporária, sem expor o repositório BakePrice ao contexto do modelo.

## Fluxo

1. A descoberta recolhe apenas os links e texto já visíveis no Safari.
2. A heurística local calcula a relevância inicial.
3. Todos os posts visíveis seguem para IA (máximo de 25 por execução). A pontuação heurística e os sinais negativos são enviados como contexto, não como filtro eliminatório.
4. Os candidatos são enviados em lote, até 25 por execução; usernames têm até 30 caracteres e legendas até 1.000 caracteres. Assim, publicações com pontuação heurística 0 também podem ser avaliadas pelo modelo.
5. O OpenCode devolve classe (`relevant`, `maybe`, `irrelevant`), pontuação, confiança, motivo curto e ação sugerida (`review` ou `skip`).
6. O dashboard apresenta a avaliação. O utilizador continua a decidir manualmente se adiciona uma publicação à fila.

Durante a chamada, o dashboard apresenta um indicador animado, uma mensagem de estado e o tempo decorrido; após 10 segundos indica que está à espera do Nemotron e após 30 segundos avisa que a análise continua ativa.

Quando a IA está ativa, as publicações classificadas como `relevant` são adicionadas automaticamente à fila SQLite local, com uma nota que regista score, confiança e motivo. URLs já existentes são ignorados por deduplicação. As classificações `maybe` e `irrelevant` não são adicionadas automaticamente e continuam disponíveis para revisão manual. Esta automatização só altera a fila local: não executa likes, comentários, follows ou qualquer ação no Instagram.

## Privacidade e processamento

O BakePrice e o processo OpenCode CLI correm localmente no Mac, mas **a inferência não é local**: o prompt e os dados de classificação são enviados para a infraestrutura OpenCode Console e processados pelo modelo na cloud.

São enviados apenas username, legenda truncada e URL da publicação para associar a resposta ao resultado. Não são enviados cookies, tokens, mensagens privadas, dados da conta ou credenciais Instagram. O OpenCode gere a autenticação; o BakePrice não lê nem guarda a API key da OpenCode.

A página oficial indica que Nemotron 3.5 Lightning Free é disponibilizado por tempo limitado para recolha de feedback e melhoria do modelo. Não envies dados pessoais ou confidenciais através desta funcionalidade. Consulta também os termos atuais do OpenCode Console antes de ativar.

## Limites e custos

- A chamada é opcional e só acontece quando `OPENCODE_AI_ENABLED=true` e existem candidatos elegíveis.
- O limite é de 25 candidatos por execução.
- O modelo predefinido é `opencode/nemotron-3.5-lightning-free`, configurável por `OPENCODE_MODEL`.
- O modelo está listado como gratuito no momento da documentação consultada, mas a disponibilidade gratuita é por tempo limitado e pode mudar.
- Não existe polling nem classificação em background; a chamada acontece durante a descoberta manual.
- A classificação considera também o potencial de relação comercial: negócios com produção própria, novos menus, lançamentos sazonais, desenvolvimento de produtos e encomendas podem ser relevantes mesmo sem mencionar custos ou preços. O modelo deve exigir evidência de atividade profissional no setor e não confundir esse potencial com contas pessoais ou lifestyle. A classificação é uma sugestão probabilística, não uma decisão definitiva. Legendas curtas, usernames ambíguos e contexto incompleto podem reduzir a confiança.
- Erros do CLI, autenticação ou modelo indisponível são apresentados como erro da descoberta; não são convertidos em classificação negativa.

## Validação

```bash
npm run typecheck
npm test
```

A validação unitária usa um runner simulado; é necessário testar uma chamada real no Mac depois de autenticar o OpenCode e confirmar o modelo em `/models`.
