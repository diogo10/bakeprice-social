# Descoberta de publicações visíveis no Safari

## Utilização

1. Inicia o dashboard local em macOS.
2. Introduz a palavra-passe do painel.
3. Abre o Instagram no Safari autenticado.
4. Navega manualmente até ao feed ou perfil pretendido e faz scroll para carregar publicações.
5. No dashboard, seleciona **Encontrar publicações visíveis no Safari**. O comando procura um separador do Instagram em todas as janelas abertas do Safari; não precisa de ser o separador atualmente selecionado.
6. Revê os URLs, texto recolhido e pontuação heurística. Seleciona **Adicionar à fila** apenas nas publicações relevantes.

A recolha limita-se a um máximo de 25 links visíveis por execução (o endpoint permite 1–50). Não faz scroll, não abre publicações, não visita perfis e não tenta carregar mais conteúdo por si própria. Repete a operação depois de navegares manualmente no Safari.

## Dados recolhidos

Para cada link de publicação reconhecido (`/p/`, `/reel/` ou `/tv/`), tenta recolher o username a partir de um link de perfil e a legenda a partir de elementos de texto do artigo (`span[dir=auto]`), escolhendo o candidato textual mais longo e limitando-o a 1.000 caracteres. Filtra rótulos comuns da interface como Follow, Suggested for you, Liked by, More e contagens isoladas. Também descarta candidatos que misturem avisos de recomendações com texto de localização (por exemplo, «Suggested for you» seguido de nomes de cidades), em vez de os apresentar como legenda. A estrutura do DOM do Instagram muda frequentemente; alguns campos podem continuar vazios ou conter ruído. URLs são normalizados e deduplicados.

A pontuação apresentada é uma **heurística local ponderada**: dá mais peso a termos específicos de pastelaria, confeitaria e sobremesas; considera o username apenas como sinal secundário quando a legenda também sugere atividade recente; e penaliza fornecedores de embalagens/impressão, eventos/exposições e promoções genéricas. Palavras vagas como “money” não bastam para classificar um post como custos e preços. Os sinais negativos são apresentados na interface. Não é IA, não usa um serviço externo e não deve ser interpretada como avaliação semântica. A classificação por IA fica para uma etapa posterior, depois de escolher/configurar um fornecedor e definir os dados que podem ser enviados.

## Segurança e limites

- O comando só lê o DOM atualmente visível na página aberta no Safari normal.
- Não lê cookies, tokens, localStorage, mensagens ou dados de autenticação.
- Não clica, não faz scroll automático, não segue contas, não comenta e não dá likes.
- Nenhuma publicação é guardada automaticamente: cada resultado tem de ser revisto e adicionado manualmente à fila.
- A fila SQLite continua local e deduplica URLs.
- O comportamento depende da estrutura atual do Instagram e deve ser validado no Safari real em macOS.
