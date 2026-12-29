export type BakePriceRelevance = {
  score: number;
  matchedTopics: string[];
  excludedSignals: string[];
};

export function scoreBakePriceRelevance(caption: string, username = ""): BakePriceRelevance {
  const text = `${username} ${caption}`.toLocaleLowerCase("pt-PT");
  const topics = [
    ["pastelaria", /pastelaria|pastry|patisserie|bakery|baker(?:y|ies)?/i, 35],
    ["confeitaria", /confeitaria|confeiteir[oa]|confectionery|cake design/i, 35],
    ["bolos e sobremesas", /\bbolos?\b|\bsobremesas?\b|\bdoces?\b|\btartes?\b|\btortas?\b|\bcakes?\b|\bdesserts?\b|\bcupcakes?\b|\bcookies?\b/i, 30],
    ["custos e preços", /\bcusto(?:s)?\b|\bpreço(?:s)?\b|\bprecificação\b|\bmargem(?:s)?\b|\brentabilidade\b|\bfood cost\b|\bpricing\b|\bprofit margin\b/i, 20],
    ["produção alimentar", /\bprodução\b|\breceita(?:s)?\b|\bingredientes\b|\bficha técnica\b|\bbaking\b|\bbaked\b|\brecipe(?:s)?\b|\bingredients\b/i, 20],
  ] as const;
  const negative = [
    ["fornecedores de embalagens e impressão", /\bembalagen(?:s)?\b|\bpackaging\b|\bcustom[- ]printed\b|\bprinting\b|\brótulos\b|\blabels\b/i],
    ["eventos e exposições", /expositor(?:es)?|feira de negócios|empreendedores|evento corporativo/i],
    ["promoção genérica", /siga nossa página|follow for more|giveaway|sorteio/i],
  ] as const;
  const matchedTopics = topics.filter(([, pattern]) => pattern.test(text)).map(([name]) => name);
  const excludedSignals = negative.filter(([, pattern]) => pattern.test(text)).map(([name]) => name);
  const baseScore = topics.reduce((sum, [, pattern, weight]) => sum + (pattern.test(text) ? weight : 0), 0);
  const handleHint = /doce|sweet|pastel|cake|bolo|bakery|patisserie/i.test(username) && /delicios[oa]|semana|novidade|menu|encomenda/i.test(caption);
  const score = Math.max(0, Math.min(100, baseScore + (handleHint ? 15 : 0) - excludedSignals.length * 40));
  return { score, matchedTopics: [...matchedTopics], excludedSignals: [...excludedSignals] };
}
