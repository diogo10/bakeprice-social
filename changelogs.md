# BakePrice Social — Changelog e registo do projeto

> Documento de referência do projeto. Atualizar este ficheiro sempre que houver alterações relevantes ao código, integrações, campanhas, decisões técnicas ou estado de publicação.
>
> Última atualização: 2026-12-29  
> Repositório: https://github.com/diogo10/bakeprice-social  
> Branch principal: `main`

## 0.1.2 — 2026-12-29

- Corrigida a política CSP do Helmet para não atualizar pedidos HTTP do dashboard local para HTTPS em desenvolvimento. A diretiva `upgrade-insecure-requests` mantém-se ativa em produção.
- Adicionado teste de API para garantir que a política CSP local não força HTTPS.

## Correção adicional — 2026-12-29

- O botão «Abrir Instagram no Safari» valida agora a palavra-passe do painel antes de chamar a API e direciona o utilizador para o campo em falta.
- Adicionados logs de diagnóstico no browser para o clique, início do pedido, resposta HTTP e erros. A palavra-passe nunca é registada.

## 1. Objetivo do projeto

Construir uma ferramenta privada para planear, preparar, analisar e publicar conteúdos do Instagram da BakePrice, com foco nos mercados de Portugal (PT) e Brasil (BR).

Objetivos de negócio:
- Reativar a aplicação BakePrice e a presença no Instagram.
- Recuperar antigos utilizadores e adquirir novos utilizadores/subscritores.
- Criar uma comunidade em torno da gestão de custos, fichas técnicas, preços e rentabilidade na pastelaria/confeitaria e produção alimentar.
- Reduzir trabalho manual na preparação e publicação de conteúdos.

Conta Instagram alvo: `@bakepriceofficial`.

Site: https://www.bakeprice.com  
App Flutter: https://github.com/diogo10/hellopricing-flutter  
Website: https://github.com/diogo10/hellojussy-bakepricewebsite  
Automação social: https://github.com/diogo10/bakeprice-social

## 2. Princípios e decisões

- Manter a identidade visual existente da BakePrice.
- Preferir ferramentas e infraestrutura gratuitas ou de baixo custo.
- O utilizador pretende publicar através de um único comando de terminal, idealmente `npm run post:instagram`.
- Publicações reais são operações de escrita e têm de exigir confirmação explícita, digitando exatamente `PUBLICAR`.
- Não considerar uma campanha publicada apenas porque foi criado um content container. Confirmar a resposta final de publicação e guardar o ID/permalink.
- Nunca expor, colocar no Git ou pedir no chat passwords, API keys, tokens OAuth ou outros segredos.
- Não afirmar que uma publicação foi feita sem confirmação explícita da API.
- Testes de leitura/descoberta não provam que a publicação real funciona.
- Não repetir automaticamente uma publicação quando o resultado for ambíguo: primeiro verificar o estado no Instagram para evitar duplicados.

## 3. Funcionalidades BakePrice comunicadas para conteúdos

A app BakePrice inclui ou pretende destacar:
- Fichas técnicas e receitas.
- Cadastro de ingredientes/insumos reutilizáveis.
- Cálculo de custos e recálculo quando os custos dos insumos mudam.
- Precificação, margens e markup.
- Inclusão de despesas, impostos, salário e objetivos.
- Histórico de preços.
- Exportação de fichas técnicas em PDF.
- Agrupamento de fichas e insumos extras.

Pilares editoriais definidos:
1. Educação: custos, margens, preço e rentabilidade.
2. Demonstração: funcionalidades e exemplos de utilização.
3. Conversão: benefícios, regresso da BakePrice e convite à utilização.

Ritmo inicial sugerido: três publicações por semana e Stories de apoio.

Mensagem de campanha sugerida: **“O BakePrice está de volta. E os teus lucros também.”**

## 4. Evolução do repositório e alterações técnicas

### Base da aplicação

O repositório `bakeprice-social` foi estruturado como uma aplicação Node.js com Express e TypeScript, com:
- Dashboard privado.
- APIs autenticadas.
- Planeamento editorial e rascunhos.
- Integração Composio para Instagram.
- Persistência SQLite.
- Testes unitários e testes de integração.
- Comandos CLI para verificações e publicação.

A versão indicada no README/package é `0.1.1`.

### Correções e marcos anteriores

| Marco | Alteração | Estado conhecido |
|---|---|---|
| Commit `551e21a` | Correção de batch/history SQLite | Integrado em `main` |
| Commit `b67a807` | Isolamento do contador de recomendações nos testes da API | Integrado em `main` |
| Commit `578471b` | Alinhamento de fixtures e testes SQLite | Integrado em `main` |
| PR #15 / commit `2f5b736` | Preparação do publicador Instagram com confirmação explícita | Utilizador confirmou merge |
| PR #16 | Preparação de assets e layout de dados da campanha de regresso | Utilizador confirmou merge |
| PR #17 / commit `08e6179` | SQLite como fonte de verdade da campanha | Integrado, mas introduziu erros de sintaxe |
| PR #18 / commit `c38eb58` | Correção de sintaxe no store editorial SQLite | Criado para corrigir PR #17; utilizador confirmou posteriormente que os comandos de testes/typecheck passaram |
| Commit `a81444a` | Primeira tentativa de resolver schemas do publicador via referências `schemaRef` | Push direto para `main`; não resolveu o erro em execução |
| Commit `8dfb404` | Logs por etapa, pesquisa separada de ferramentas, slug de publicação atualizado, extração de IDs mais explícita e verificações de estado | Push direto para `main`; CI falhou, causa ainda não apurada |

Nota: os estados acima refletem o histórico da conversa e as verificações disponíveis. Confirmar sempre o estado atual no GitHub antes de assumir que um commit, PR ou workflow continua no mesmo estado.

### Erro SQLite no PR #17 e correção

O PR #17 introduziu corrupção sintática em `src/editorial-store.ts`:
- Declaração `const selectDraft = db.prepare(...)` ficou truncada.
- O fecho do bloco `db.exec(...)` foi removido.

O PR #18 restaurou a declaração e o terminador SQL. Mais tarde, o utilizador confirmou que os comandos de testes e typecheck passaram. Este incidente deve servir de alerta: não fazer substituições textuais frágeis em blocos grandes; validar o diff e executar testes antes de integrar.

## 5. Campanha de regresso Instagram

Campanha:
- ID editorial: `bakeprice-comeback-pt-2026-12`
- Mercado: Portugal.
- Canal/formato: Instagram Feed — imagem única.
- Criativo: `data/instagram/comeback/bakeprice-comeback-instagram.jpg`
- URL público usado pelo publicador:
  https://raw.githubusercontent.com/diogo10/bakeprice-social/main/data/instagram/comeback/bakeprice-comeback-instagram.jpg

A imagem foi versionada no repositório. Atenção: a imagem inicial foi criada sem o ficheiro original do logótipo oficial; o logótipo nela representado foi recriado visualmente e não deve ser tratado como o ficheiro oficial aprovado. Se a fidelidade do logótipo for importante, obter o asset oficial antes de novas peças.

Legenda atual no script/campanha:

> O BakePrice está de volta. E os teus lucros também. 💗
>
> Saber quanto custa produzir é o primeiro passo para definir preços com confiança.
> Com o BakePrice, cria fichas técnicas, calcula custos e margens e acompanha a rentabilidade de cada produto.
>
> Menos contas à mão. Mais clareza para fazer crescer o teu negócio.
>
> Conhece o BakePrice em bakeprice.com
>
> #BakePrice #Pastelaria #Confeitaria #GestãoDeCustos #Precificação #Empreendedorismo #NegócioDePastelaria

A campanha é guardada em SQLite, na tabela `instagram_campaigns`, e o estado de publicação é persistido. O publicador bloqueia campanhas já marcadas como publicadas.

## 6. Integração Composio e Instagram

Contexto confirmado na conversa:
- O utilizador tem conta Composio.
- A conta Instagram Creator está conectada no Composio.
- O teste `npm run test:integration` passou anteriormente com 7/7 verificações de leitura/ligação, toolkit e descoberta de ferramentas.
- Esses testes não publicaram conteúdo e não provam que as ferramentas de escrita estejam corretamente configuradas.
- O assistente não tem acesso direto às credenciais/conta Composio do utilizador; a validação real tem de ser executada no ambiente local do utilizador.

Segurança:
- Um segredo/API key foi anteriormente exposto em contexto de conversa e foi recomendado rodá-lo/rotacioná-lo.
- Uma palavra-passe de painel também foi exposta numa captura de ecrã e foi recomendado alterá-la.
- Nunca reutilizar valores antigos, nem os reproduzir neste documento.
- Confirmar que o `.env` está ignorado pelo Git e que os segredos foram rodados.
- Não colocar valores reais de `.env` em logs, issues, commits ou capturas de ecrã.

### Publicador CLI

Comando pretendido:

```bash
npm run post:instagram
```

O script atual em `scripts/post-instagram.ts`:
- Lê `COMPOSIO_API_KEY`, `COMPOSIO_USER_ID` e `COMPOSIO_CONNECTED_ACCOUNT_ID` do ambiente.
- Usa `BAKEPRICE_INSTAGRAM_USERNAME`, por omissão `bakepriceofficial`.
- Usa o JPEG versionado e URL público fixo.
- Consulta o estado da conta conectada.
- Cria uma sessão Composio para o toolkit Instagram.
- Tenta descobrir schemas das ferramentas de perfil, criação de media e publicação.
- Mostra imagem/legenda e exige a confirmação literal `PUBLICAR`.
- Guarda o estado/metadata da publicação em SQLite.

### Problemas ainda por resolver no publicador

O utilizador executou `npm run post:instagram` mais do que uma vez e recebeu:

```text
[ERRO] Não foi possível obter os três schemas completos. Nada foi publicado.
```

Foi feita uma primeira correção para resolver referências `schemaRef`, mas o erro persistiu mesmo depois de o utilizador confirmar que tinha o código atualizado.

Na revisão posterior foram identificados estes riscos/problemas:
1. A descoberta de três ferramentas através de pesquisa semântica pode não devolver todos os slugs.
2. A leitura da estrutura de resposta do Composio pode não corresponder ao formato real devolvido pelo SDK.
3. A resolução de `schemaRef` pode não estar a construir os argumentos exatos esperados pelo meta-tool.
4. A chamada de perfil assume argumentos vazios, embora o schema real possa exigir campos.
5. A extração de IDs tem de distinguir explicitamente ID de utilizador Instagram, ID do content container e ID da publicação.
6. Os argumentos de criação/publicação têm de ser construídos a partir dos schemas efetivamente devolvidos, sem adivinhar nomes de campos.
7. O README contém referências antigas/desalinhadas sobre nomes de ferramentas. Atualizar documentação apenas depois de validar o slug real devolvido pelo toolkit.
8. O código atual faz validação incompleta do envelope de resposta do Composio. Confirmar os formatos de sucesso/erro reais antes de depender de `resultType`.
9. A persistência SQLite depois de uma publicação bem-sucedida precisa de proteção contra falha entre a publicação remota e o registo local. Em caso de erro ambíguo, não repetir automaticamente.

O último commit conhecido da tentativa de melhoria é `8dfb404e2a99e1f6286167316f298c83c3062a02`. A execução CI associada foi reportada como falhada:
- Workflow run: `51324987569`
- Job: `158557476134`
- Job name: `test`
- O endpoint de logs devolveu 404/BlobNotFound; a causa concreta da falha não foi obtida durante a conversa.

**Estado operacional: o publicador NÃO está validado e NÃO deve ser usado para publicar ainda.** O utilizador não confirmou nenhuma publicação real através do comando. As mensagens de erro recebidas indicaram explicitamente que nada foi publicado.

## 7. Ambiente, configuração e comandos

Requisitos indicados no README:
- Node.js 22.22.3+.
- SDK `@composio/core` 0.36.0 (conforme lockfile consultado).
- SQLite via `node:sqlite`.
- Variáveis de ambiente locais em `.env`.

Variáveis principais:
- `COMPOSIO_API_KEY`
- `COMPOSIO_USER_ID`
- `COMPOSIO_CONNECTED_ACCOUNT_ID`
- `COMPOSIO_AUTH_CONFIG_ID` (opcional, validar compatibilidade antes de usar)
- `DASHBOARD_PASSWORD`
- `PORT`
- `BAKEPRICE_DATABASE_PATH`
- `BAKEPRICE_INSTAGRAM_USERNAME`

Comandos existentes/documentados incluem:
- `npm run dev`
- `npm run typecheck`
- `npm test`
- `npm run test:integration`
- `npm run test:integration:schemas`
- `npm run test:integration:instagram`
- `npm run test:integration:analytics`
- `npm run test:integration:recommendations`
- `npm run test:integration:overview`
- `npm run test:integration:insights`
- `npm run test:integration:editorial`
- `npm run test:integration:editorial-sqlite`
- `npm run test:integration:editorial-markets`
- `npm run post:instagram`

Os testes de integração podem requerer servidor local ativo e/ou credenciais reais. Distinguir sempre testes de leitura dos testes que escrevem dados locais. O comando de publicação é uma operação remota de escrita.

## 8. Dashboard, analytics e planeamento editorial

Funcionalidades documentadas no README:
- Verificação de saúde e diagnósticos de ligação.
- Leitura de perfil e media recentes.
- Analytics agregados (likes, comentários, engagement estimado, formatos e top posts), conforme campos devolvidos pela API.
- Comparação de desempenho por formato e tema.
- Snapshots semanais agregados.
- Recomendações heurísticas localizadas para PT e BR.
- Calendário editorial semanal de cinco slots (três posts de feed e dois Stories).
- Geração, armazenamento, edição e revisão de rascunhos em SQLite.
- Histórico de revisões, aprovação e rejeição locais.

Aprovação editorial não equivale a publicação. O calendário e os rascunhos não publicam automaticamente. As recomendações são heurísticas e não previsões de alcance/vendas.

## 9. Estado atual e próximos passos

Prioridade imediata: corrigir e validar o comando de publicação de forma determinística.

Sequência recomendada:
1. Obter o erro completo do CI do commit atual e corrigir primeiro typecheck/testes.
2. Inspecionar no ambiente local a resposta real de `session.search()` e do meta-tool de schemas, removendo/mascarando tokens, IDs sensíveis e dados pessoais dos logs.
3. Confirmar os slugs exatos disponíveis no toolkit Instagram ligado à conta, sem assumir nomes com base apenas em documentação ou pesquisa web.
4. Implementar descoberta determinística por slug e resolução de schema conforme a versão real do SDK/API.
5. Criar testes unitários com fixtures reais anonimizadas para os formatos de resposta de pesquisa, schemaRef, sucesso e erro.
6. Garantir que o modo diagnóstico nunca executa ferramentas de escrita.
7. Validar o perfil autenticado e os argumentos com os schemas reais.
8. Só então testar criação de content container com aprovação explícita e verificar o estado antes de publicar.
9. Após publicação, confirmar media ID/permalink e persistir o resultado; tratar falhas ambíguas sem repetir a publicação.

Critérios mínimos antes de declarar o publicador pronto:
- `npm run typecheck` passa.
- `npm test` passa.
- CI no GitHub Actions fica verde.
- Descoberta dos três schemas é demonstrada com logs sem segredos.
- Perfil autenticado é confirmado como `@bakepriceofficial`.
- Os argumentos de criação e publicação são validados contra schemas atuais.
- A confirmação `PUBLICAR` continua obrigatória.
- A resposta final da Meta/Instagram confirma publicação e devolve identificador utilizável.


### Diagnóstico determinístico dos schemas de publicação (2026-12-23)

- Foi adicionado `scripts/diagnose-instagram-publish.ts` e o comando `npm run diagnose:instagram-publish`.
- O diagnóstico é estritamente read-only: verifica a conta conectada, pesquisa os três casos de uso Instagram e chama `COMPOSIO_GET_TOOL_SCHEMAS` apenas para slugs efetivamente devolvidos pela pesquisa. Não executa ações Instagram nem cria/publica media.
- O output mostra a estrutura sanitizada das respostas e os schemas de entrada para identificar o formato real devolvido pelo projeto Composio.
- Este passo foi necessário porque o publicador atual só extrai schemas de `toolSchemas/tool_schemas`, enquanto o teste de integração existente já documenta que os resultados de pesquisa também podem expor slugs em `primaryToolSlugs` e `relatedToolSlugs`.
- Documentação consultada para SDK `@composio/core 0.36.0`: `session.search()`, `session.execute()` e o meta-tool `COMPOSIO_GET_TOOL_SCHEMAS` com `tool_slugs`, `include` e `session_id`.
- Ainda não foi alterado o fluxo que cria ou publica media. Próximo passo: executar o diagnóstico localmente, rever os schemas reais devolvidos e então corrigir o publicador com os campos exatos. Não executar `npm run post:instagram` até essa revisão.
- O CI do GitHub Actions fica temporariamente fora dos critérios de diagnóstico, conforme indicação do utilizador de que a quota de Actions está esgotada; isso não é tratado como falha de código.


### Ficheiro de log do diagnóstico Instagram (2026-12-28)

- O comando `npm run diagnose:instagram-publish` passou a guardar toda a saída num ficheiro local `logs/instagram-publish-diagnostic.log`.
- O terminal apresenta apenas o caminho do ficheiro no fim da execução.
- O caminho pode ser personalizado com `BAKEPRICE_DIAGNOSTIC_LOG_PATH`.
- A pasta `logs/` e ficheiros `.log` são locais e não devem ser versionados; `.gitignore` já ignora `*.log`.
- O diagnóstico continua read-only e não executa ações de criação ou publicação no Instagram.


### Correção do fluxo de schemas do publicador Instagram (2026-12-28)

- O log de diagnóstico confirmou que as três ferramentas necessárias são devolvidas com schemas completos: `INSTAGRAM_GET_USER_INFO`, `INSTAGRAM_POST_IG_USER_MEDIA` e `INSTAGRAM_POST_IG_USER_MEDIA_PUBLISH`.
- O publicador deixou de tentar resolver schemas incompletos de ferramentas relacionadas que não fazem parte do fluxo de publicação de uma única imagem.
- A descoberta passa a pesquisar e validar apenas os três slugs necessários, interrompendo com erro explícito se algum schema essencial não vier completo.
- Removido o envio de `media_type: IMAGE`: o schema real não aceita esse valor (enum limitado a `REELS`, `CAROUSEL` e `STORIES`). Para imagem única, o pedido deve enviar `image_url` e `caption`, além de `ig_user_id` obrigatório.
- Ainda falta validar a execução real com uma publicação controlada. O código mantém a confirmação explícita `PUBLICAR`; não executar sem rever a conta, imagem e legenda apresentadas no terminal.
- CI continua fora do diagnóstico por quota de GitHub Actions esgotada, conforme indicado pelo utilizador.

## 10. Como usar este changelog como referência

Antes de qualquer alteração futura:
1. Ler este ficheiro.
2. Consultar o estado atual do repositório e não assumir que o histórico aqui substitui o código.
3. Comparar as alterações pretendidas com a secção “Problemas ainda por resolver”.
4. Atualizar este ficheiro no mesmo conjunto de alterações quando houver um marco relevante.
5. Registar commit/PR, testes executados e respetivo resultado.
6. Separar factos confirmados, hipóteses e tarefas pendentes.

Este documento é um registo de continuidade do projeto, não uma garantia de que o estado descrito permanece igual ao estado atual do GitHub.


### Logs persistentes do publicador Instagram (2026-12-28)

- O comando `npm run post:instagram` passa a acrescentar eventos estruturados em JSON Lines ao ficheiro local `logs/instagram-publish.jsonl`.
- Cada registo inclui timestamp ISO, nível (`info`/`error`), etapa, mensagem e detalhes técnicos não secretos.
- São registados o início, etapas já instrumentadas, cancelamento, sucesso (incluindo ID/permalink quando devolvidos) e falhas.
- O caminho pode ser personalizado com `BAKEPRICE_INSTAGRAM_LOG_PATH`.
- A pasta/ficheiro é local; `.gitignore` já ignora ficheiros `*.log`, mas o novo ficheiro tem extensão `.jsonl`. A alteração inclui também a regra para ignorar `logs/*.jsonl`, evitando publicar logs de execução.
- Os logs não devem conter API keys, tokens, passwords, legenda integral nem URLs de imagem. O registo é best-effort: uma falha ao escrever o ficheiro é reportada no terminal e não interrompe o fluxo Instagram.


### Comando local de campanha (2026-12-28)

- Adicionado `npm run campaign` como ponto de entrada simples para iniciar o fluxo local de revisão e publicação Instagram.
- O comando reutiliza `scripts/post-instagram.ts` (equivalente a `npm run post:instagram`); não inicia servidor permanente, não usa Telegram, webhooks, Render ou Vercel.
- A revisão acontece no terminal e a publicação continua protegida pela confirmação literal `PUBLICAR`.
- Documentação criada em `docs/campaign.md`, com referência no README e ligação cruzada em `docs/post-instagram.md`.
- Limitação explicitada: nesta etapa o comando utiliza a campanha, imagem e legenda já configuradas no publicador. A geração automática de novos conteúdos e imagens com IA ainda não está implementada.
- O computador precisa de estar ligado apenas durante a execução. A publicação continua a depender de Internet e de credenciais Composio válidas.
- Não foram executados testes locais nesta alteração; a validação de typecheck/testes fica pendente após o utilizador atualizar o repositório.


## 2026-12-28 — Fila local de interação manual com Instagram

- Adicionada uma secção de interação manual ao dashboard.
- O botão abre uma nova janela normal do Safari em macOS, preservando a sessão de navegação habitual.
- O operador navega manualmente pelas páginas que já segue, copia o URL de uma publicação e adiciona-a à fila local.
- Criada a tabela SQLite `instagram_engagement_queue`, com deduplicação por URL e estados `pending`, `reviewed`, `liked` e `skipped`.
- Adicionados endpoints autenticados para abrir Safari, adicionar/listar oportunidades e atualizar estados.
- Adicionado teste unitário para persistência em memória, deduplicação e transições de estado.
- Documentado o fluxo em [docs/instagram-engagement.md](docs/instagram-engagement.md) e no README.

### Decisões e limitações

- Não foi implementada automação de likes, comentários ou follows. O estado `liked` só é registado depois de o operador executar manualmente o like no Instagram.
- A descoberta automática do feed e da lista de contas seguidas não faz parte desta versão; a captura do URL é manual.
- SafariDriver/WebDriver foi descartado para este caso porque a Apple isola as janelas de automação dos dados e cookies normais do Safari. A abertura é feita numa janela normal do Safari através de AppleScript.
- A base de dados de engagement é local (`data/bakeprice-engagement.sqlite`) e não deve ser versionada.
- A abertura automática do Safari só funciona quando o servidor do BakePrice corre localmente em macOS.



### Ajuste de abertura do Instagram no Safari existente (2026-12-28)

- O botão deixou de pedir ao Safari para criar sempre uma nova janela.
- O AppleScript ativa o Safari e cria/seleciona um novo separador na janela da frente; só cria uma janela quando o Safari ainda não tem nenhuma.
- O novo separador usa o perfil e a sessão normal do Safari. O BakePrice não controla nem lê o conteúdo desse separador.
- Atualizados README e `docs/instagram-engagement.md` com o comportamento e as limitações.
- Adicionado teste unitário para verificar a construção do AppleScript, incluindo o caso sem janelas abertas.
- Não foram executados testes macOS/Safari neste ambiente. O utilizador irá fazer pull da branch e validar localmente; `npm run typecheck` e `npm test` permanecem por executar nesta alteração.


### Diagnóstico read-only da sessão Safari autenticada (2026-12-29)

- Adicionado `npm run diagnose:safari-session`, que abre o Instagram num separador do Safari normal e lê URL, título, estado de carregamento e presença do formulário de login.
- O diagnóstico usa Apple Events no perfil/sessão normal do Safari; requer o menu Desenvolvimento e a opção «Permitir JavaScript a partir de Apple Events».
- Não lê cookies, tokens ou armazenamento local e não executa likes, comentários, follows ou outras ações.
- A indicação de sessão aparentemente autenticada é apenas heurística e não confirma a identidade da conta.
- SafariDriver não foi usado porque gere uma sessão WebDriver separada e não permite anexar-se de forma suportada à janela normal já autenticada.
- Adicionados testes unitários para a construção do script e interpretação dos resultados.
- A execução real depende de validação local em macOS; não foi possível executá-la neste ambiente.


### Descoberta read-only de publicações visíveis no Safari (2026-12-29)

- Adicionado endpoint autenticado `POST /api/instagram/engagement/safari/discover`, que lê no Safari normal até 25 links de posts/reels/vídeos já visíveis na página (limite configurável de 1–50).
- Recolhe URL, username quando disponível e texto visível do artigo; normaliza e deduplica URLs.
- Adicionada interface para rever os resultados e adicionar individualmente cada publicação à fila SQLite. Nenhum resultado é guardado sem ação explícita do operador.
- A relevância é uma pontuação heurística local por palavras-chave; não é IA e não envia conteúdo a serviços externos.
- Não automatiza scroll, navegação por perfis, likes, comentários ou follows; não lê cookies, tokens ou armazenamento local.
- Adicionados testes unitários para geração do script e validação/deduplicação dos resultados.
- A validação real da recolha depende de Safari/Instagram em macOS; typecheck e suite completa ainda não foram executados neste ambiente.


### Correção da seleção do separador Safari (2026-12-29)

- A descoberta procura agora um separador do Instagram em todas as janelas abertas do Safari, em vez de assumir que o separador ativo da janela frontal é o Instagram.
- Se não existir nenhum separador Instagram, devolve uma mensagem de diagnóstico explícita.
- Adicionado teste unitário para a procura em todas as janelas e atualizado o guia de utilização.


### Melhoria da extração e relevância do feed Safari (2026-12-29)

- A extração privilegia agora texto de elementos `span[dir=auto]` dentro do artigo, em vez de copiar todo o texto do cartão, e tenta obter o username através de um link de perfil.
- Filtra rótulos comuns da interface do Instagram (Follow, Suggested for you, Liked by, More, contagens isoladas, entre outros).
- A pontuação heurística inclui penalizações para conteúdo de eventos/exposições e promoções genéricas, apresentando os sinais negativos encontrados.
- Adicionados testes para limpeza de legendas e ruído da interface.
- Continua a ser uma heurística local, não uma classificação por IA; o DOM do Instagram pode mudar e requer validação manual no Safari.


### Correção de sintaxe na validação de URLs Safari (2026-12-29)

- Corrigida a expressão regular de validação do URL do Instagram em `src/safari-discovery.ts`, que impedia o arranque do servidor com erro de transformação do TypeScript.
- Reparado também o bloco de validação dos URLs de publicação para manter a verificação de host, caminho e duplicados.
- A correção foi revista no código remoto; execução de `npm run typecheck` e `npm test` ainda pendente.


### Filtro adicional de metadados de recomendações Instagram (2026-12-29)

- A extração descarta agora candidatos de legenda que contenham rótulos como “Suggested for you”, “Liked by … and others” ou “View all comments”, mesmo quando aparecem concatenados com texto de localização.
- A interface apresenta uma mensagem explícita quando não existe legenda fiável, em vez de mostrar metadados da interface como conteúdo.
- Adicionado teste para o caso observado no feed (rótulo de recomendação seguido de nomes de cidades).


### Ajuste da relevância BakePrice após validação do feed (2026-12-29)

- Extraída a pontuação para `src/instagram-relevance.ts`, com pesos diferenciados para pastelaria, confeitaria, sobremesas, custos/preços e produção alimentar.
- O username é usado apenas como sinal secundário quando acompanhado por contexto de legenda compatível; não determina sozinho a relevância.
- Adicionada penalização para fornecedores de embalagens/impressão, eventos/exposições e promoções genéricas.
- Termos vagos como “money” deixam de ser suficientes para classificar um post como custos e preços.
- Adicionados testes para sobremesas, contas de pastelaria, fornecedores de embalagens e menções genéricas a dinheiro.


### Classificação opcional por IA para descoberta Safari (2026-12-29)

- Adicionado classificador opcional via OpenAI API (`OPENAI_API_KEY`, modelo configurável por `OPENAI_MODEL`, predefinição `gpt-4o-mini`).
- A heurística local atua como primeiro filtro: apenas candidatos com score >= 15 e sem sinais negativos são enviados, em lote limitado a 25.
- A IA devolve classe (relevant/maybe/irrelevant), score, confiança, motivo e ação sugerida; a interface apresenta a avaliação sem adicionar publicações automaticamente.
- Sem API key, a descoberta continua a funcionar sem IA. A chave permanece no backend e nunca é exposta ao browser.
- Apenas username, legenda limitada a 1.000 caracteres e URL são enviados à API; cookies, tokens e dados de autenticação não são lidos nem enviados.
- Adicionados testes unitários para modo desativado, parsing, validação de URLs e erros do fornecedor.
- Configuração, dados enviados, limites e custos documentados em `docs/instagram-ai-classification.md`.


### Migração da classificação Safari para OpenCode + Nemotron (2026-12-29)

- Removida a integração direta com Ollama/OpenAI da classificação Safari; o backend invoca o OpenCode CLI instalado localmente através de `opencode run --format json`.
- Modelo predefinido: `opencode/nemotron-3.5-lightning-free`, configurável por `OPENCODE_MODEL`; ativação explícita por `OPENCODE_AI_ENABLED=true`.
- Reutiliza a autenticação OpenCode Console existente; o BakePrice não guarda uma API key de IA.
- A execução é feita a partir de uma pasta temporária e usa o agente `plan`; apenas username, legenda truncada (1.000 caracteres) e URL de posts elegíveis são enviados, até 25 por execução.
- Atualizados README, `.env.example`, documentação e testes para o protocolo JSONL do CLI, validação das respostas e erros de execução.
- Clarificado que o processo corre no Mac, mas a inferência é cloud através do OpenCode Console; o modelo gratuito pode estar disponível por tempo limitado.
- A fila e as interações Instagram continuam locais e manuais; a IA apenas sugere classificações.
- **Validação pendente:** `npm run typecheck`, `npm test` e chamada real no Mac com OpenCode autenticado e Nemotron selecionado.


### Correção da apresentação da classificação IA no dashboard (2026-12-29)

- Corrigida a renderização dos cartões de descoberta Safari: o bloco que apresentava o resultado IA tinha sido inserido por engano na renderização da fila, onde referenciava uma variável `post` inexistente.
- A variável `ai` é agora criada dentro do cartão de descoberta, antes de ser adicionada ao DOM. A fila manual deixa de tentar renderizar informação de classificação.
- Adicionado `opencode.jsonc` na raiz do projeto com Nemotron 3.5 Lightning Free como modelo predefinido e agente `plan`.
- Corrigido também o import do modelo predefinido no backend.
- Validação pendente: `npm run typecheck`, `npm test` e teste visual do dashboard no Mac.


### Ajuste do filtro de classificação IA (2026-12-29)

- Removido o bloqueio por score heurístico mínimo: todos os posts visíveis no Safari (até 25 por execução) são agora enviados ao classificador quando a IA está ativada.
- A heurística continua a calcular relevância e sinais negativos, mas passa a ser contexto para a IA em vez de impedir a classificação. Isto permite ao Nemotron avaliar legendas ambíguas ou com score 0.
- Quando a IA está desligada, o dashboard distingue esse estado de uma publicação ainda não classificada.
- **Privacidade:** ao ativar a IA, usernames, legendas truncadas e URLs de todos os posts visíveis até ao limite são enviados ao OpenCode Console.
- Validação pendente: typecheck, testes e chamada real no Mac.


### Relevância comercial e feedback de carregamento da descoberta Safari (2026-12-29)

- Afinado o prompt do Nemotron para reconhecer potencial de relação comercial com pastelarias, confeitarias, cake designers, padarias e cafés com produção própria, incluindo novos menus, lançamentos sazonais, desenvolvimento de produtos e encomendas, mesmo sem menção explícita a custos/preços.
- Reforçado que contas pessoais/lifestyle e apelos genéricos para seguir não devem ser considerados oportunidades comerciais sem evidência do setor.
- Adicionado indicador de carregamento acessível à descoberta Safari, com spinner, estado textual e tempo decorrido; a mensagem muda após 10 e 30 segundos sem simular percentagens de progresso.
- O botão fica desativado durante o pedido e o indicador desaparece tanto em sucesso como em erro.
- Atualizados testes do prompt e documentação.
- Validação pendente: `npm run typecheck`, `npm test` e teste visual no Mac.


### Adição automática à fila das publicações classificadas como relevant (2026-12-29)

- Quando a classificação IA está ativa, os resultados `relevant` são adicionados automaticamente à fila SQLite local.
- A nota de cada entrada regista score, confiança e justificação devolvidos pelo modelo.
- URLs já existentes são deduplicados; a resposta da descoberta informa quantos itens foram adicionados e quantos já estavam na fila.
- Resultados `maybe` e `irrelevant` não são adicionados automaticamente e permanecem para revisão manual.
- A automatização não executa likes, comentários, follows nem ações na conta Instagram.
- Atualizadas a documentação de classificação/interação e a mensagem de estado do dashboard.
- Validação pendente: `npm run typecheck`, `npm test` e teste real no Mac.


### Layout de administração do dashboard (2026-12-29)

- Reorganizada a interface num layout de administração com navegação lateral à esquerda.
- Criadas ligações para visão geral, interação Instagram, planeador editorial, biblioteca de rascunhos, preparação de publicação e próximas etapas.
- O menu fica fixo no desktop e adapta-se a uma barra de navegação horizontal em ecrãs pequenos.
- Mantidos os IDs dos controlos existentes para preservar os listeners e fluxos atuais.
- Validação visual e testes automatizados pendentes.
