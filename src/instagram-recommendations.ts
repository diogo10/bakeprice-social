import type { InstagramMediaRecord } from "./instagram-analytics.js";

type Analytics = {
  postCount: number;
  measuredPostCount: number;
  followers: number | null;
  mediaTypeCounts: Record<string, number>;
  topPosts: Array<{
    id: string | null;
    caption: string;
    mediaType: string;
    interactions: number | null;
  }>;
};

export type ContentMarket = "PT" | "BR";

const themes = [
  { key: "pricing", terms: ["preço", "preco", "precificação", "precificacao", "price", "preço de venda"], label: "precificação", idea: "Mostra como calcular o preço de venda sem esquecer custos e margem." },
  { key: "costs", terms: ["custo", "custos", "ingrediente", "insumo", "ficha técnica", "ficha tecnica"], label: "custos e fichas técnicas", idea: "Explica como o custo de um ingrediente altera o custo final de uma receita." },
  { key: "profit", terms: ["lucro", "margem", "rentabilidade", "markup"], label: "lucro e margem", idea: "Demonstra a diferença entre faturar e ter lucro numa encomenda." },
  { key: "production", terms: ["produção", "producao", "produção", "receita", "confeitaria", "pastelaria"], label: "rotina de produção", idea: "Mostra um processo real de produção e como organizar os custos por receita." },
];

function marketCopy(market: ContentMarket) {
  return market === "BR"
    ? { cta: "Salve para consultar depois e conheça o BakePrice pelo link da bio.", spelling: "precificação" }
    : { cta: "Guarda esta publicação e experimenta o BakePrice através do link na bio.", spelling: "precificação" };
}

function detectTheme(captions: string[]) {
  const corpus = captions.join(" ").toLocaleLowerCase("pt");
  return themes
    .map((theme) => ({ ...theme, score: theme.terms.reduce((score, term) => score + (corpus.includes(term) ? 1 : 0), 0) }))
    .sort((a, b) => b.score - a.score)[0];
}

/**
 * Produces practical content suggestions from recent-post metrics and captions.
 * This is a heuristic over the recent-media sample, not a prediction of reach.
 */
export function buildInstagramContentRecommendations(
  analytics: Analytics,
  market: ContentMarket = "PT",
) {
  const copy = marketCopy(market);
  const measuredTopPosts = analytics.topPosts.filter((post) => post.interactions !== null);
  const bestPost = measuredTopPosts.reduce<typeof measuredTopPosts[number] | null>(
    (best, post) => !best || (post.interactions ?? -1) > (best.interactions ?? -1) ? post : best,
    null,
  );
  const bestType = Object.entries(analytics.mediaTypeCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  // Prefer the theme of the strongest measured post. If its caption has no
  // recognizable theme, fall back to the wider recent sample.
  const bestPostTheme = bestPost?.caption ? detectTheme([bestPost.caption]) : null;
  const theme = bestPostTheme?.score
    ? bestPostTheme
    : detectTheme(analytics.topPosts.map((post) => post.caption).filter(Boolean));
  const evidence = analytics.measuredPostCount >= 5 ? "moderate" : analytics.measuredPostCount > 0 ? "limited" : "insufficient";
  const evidenceText = evidence === "moderate"
    ? "Baseada em várias publicações recentes com métricas disponíveis."
    : evidence === "limited"
      ? "Baseada numa amostra pequena; valida estas ideias com novos testes."
      : "Ainda não há métricas suficientes; estas são sugestões iniciais para testar.";

  const ideas = [
    {
      id: "repeat-winning-theme",
      priority: "high" as const,
      format: bestPost?.mediaType === "VIDEO" || bestPost?.mediaType === "REELS" ? "Reel" : "Carrossel",
      angle: theme.score > 0 ? theme.label : "educação sobre rentabilidade",
      hook: market === "BR" ? "Você sabe quanto realmente sobra em cada venda?" : "Sabes quanto te sobra realmente em cada venda?",
      concept: theme.score > 0 ? theme.idea : "Explica, com um exemplo simples, como calcular o custo, o preço e a margem de um produto de pastelaria.",
      rationale: bestPost
        ? `Aproveita o tema da publicação com mais interações na amostra; a publicação mais forte da amostra teve ${bestPost.interactions} interações.`
        : "Começa por um tema central do BakePrice e mede a resposta da audiência.",
      cta: copy.cta,
    },
    {
      id: "show-product-workflow",
      priority: "high" as const,
      format: "Reel",
      angle: "demonstração do produto",
      hook: market === "BR" ? "Da receita ao preço de venda em poucos passos." : "Da receita ao preço de venda, passo a passo.",
      concept: "Grava o ecrã a criar uma ficha técnica, adicionar ingredientes e rever o custo total e a margem. Usa dados fictícios ou autorizados.",
      rationale: "Mostra concretamente como o BakePrice resolve um problema, em vez de apenas enumerar funcionalidades.",
      cta: market === "BR" ? "Conheça o BakePrice e teste o cálculo na sua próxima receita." : "Conhece o BakePrice e experimenta o cálculo na tua próxima receita.",
    },
    {
      id: "saveable-checklist",
      priority: "medium" as const,
      format: "Carrossel",
      angle: "conteúdo guardável",
      hook: market === "BR" ? "5 custos que não podem ficar fora do preço." : "5 custos que não podem ficar fora do preço.",
      concept: "Cria uma checklist visual com ingredientes, embalagem, energia, mão de obra e despesas/impostos aplicáveis. Explica que os valores variam por negócio.",
      rationale: "Oferece uma referência prática que o público pode guardar e aplicar ao seu negócio.",
      cta: copy.cta,
    },
    {
      id: "community-question",
      priority: "medium" as const,
      format: "Stories",
      angle: "conversa com a comunidade",
      hook: market === "BR" ? "Qual é a maior dificuldade na hora de precificar?" : "Qual é a tua maior dificuldade ao definir preços?",
      concept: "Usa uma caixa de perguntas e recolhe dúvidas sobre custos, margem, encomendas e atualização de preços. Transforma as respostas em conteúdos futuros.",
      rationale: "Recolhe linguagem e dúvidas reais da comunidade para orientar as próximas publicações.",
      cta: market === "BR" ? "Responda à caixa: vamos abordar as dúvidas nos próximos conteúdos." : "Responde à caixa: vamos abordar as dúvidas nos próximos conteúdos.",
    },
  ];

  return {
    readOnly: true as const,
    market,
    evidence,
    evidenceText,
    sample: {
      postCount: analytics.postCount,
      measuredPostCount: analytics.measuredPostCount,
      bestMediaTypeInSample: bestType,
      topPostInteractions: bestPost?.interactions ?? null,
    },
    recommendations: ideas,
    testingPlan: [
      "Publica uma ideia de cada vez e regista alcance, interações, guardados e visitas ao perfil após 7 dias.",
      "Compara formatos e temas em vez de concluir com base numa única publicação.",
      "Repete os temas que gerarem mais guardados, comentários qualificados e visitas ao perfil.",
    ],
    limitations: [
      "As recomendações são heurísticas baseadas apenas nas publicações recentes devolvidas pela API.",
      "A distribuição por formato indica frequência na amostra, não prova que esse formato tenha melhor desempenho.",
      "A API atual não fornece métricas completas de alcance, guardados, partilhas ou conversões.",
      "As sugestões não garantem alcance, seguidores ou vendas.",
    ],
  };
}
