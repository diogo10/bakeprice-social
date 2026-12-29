export type InstagramAiClassification = {
  label: "relevant" | "maybe" | "irrelevant";
  score: number;
  confidence: number;
  reason: string;
  suggestedAction: "review" | "skip";
};

export type InstagramAiCandidate = { username: string; caption: string; postUrl: string };

type FetchLike = typeof fetch;

export async function classifyInstagramCandidates(
  candidates: InstagramAiCandidate[],
  options: { apiKey?: string; model?: string; fetchImpl?: FetchLike } = {},
): Promise<{ configured: boolean; model?: string; results: Array<InstagramAiClassification & { postUrl: string }> }> {
  if (!options.apiKey || candidates.length === 0) return { configured: Boolean(options.apiKey), model: options.model, results: [] };
  const fetchImpl = options.fetchImpl ?? fetch;
  const model = options.model || "gpt-4o-mini";
  const bounded = candidates.slice(0, 25).map((candidate) => ({
    username: candidate.username.slice(0, 30),
    caption: candidate.caption.slice(0, 1000),
    postUrl: candidate.postUrl,
  }));
  const response = await fetchImpl("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { authorization: `Bearer ${options.apiKey}`, "content-type": "application/json" },
    body: JSON.stringify({
      model,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "Classifica publicações Instagram para o BakePrice, uma ferramenta de gestão de custos, fichas técnicas, preços e margens para pastelarias, confeitarias e pequenos negócios alimentares. Usa apenas username e legenda; não infiras factos não presentes. Fornecedores de embalagens, gráficas, eventos genéricos e publicidade sem relação direta são irrelevantes. Responde em JSON com a chave results, uma entrada por postUrl, campos label (relevant|maybe|irrelevant), score (0-100), confidence (0-100), reason (máximo 240 caracteres), suggestedAction (review|skip). Considera relevant oportunidades de conversa genuína com profissionais de pastelaria/confeitaria e conteúdos sobre produção, receitas, custos ou preços. maybe quando a legenda é vaga ou incompleta." },
        { role: "user", content: JSON.stringify({ candidates: bounded }) },
      ],
    }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`OpenAI classification failed (HTTP ${response.status}). Check OPENAI_API_KEY, model access and quota.`);
  const payload = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
  const content = payload.choices?.[0]?.message?.content;
  if (!content) throw new Error("OpenAI returned an empty classification response.");
  const parsed = JSON.parse(content) as { results?: unknown };
  if (!Array.isArray(parsed.results)) throw new Error("OpenAI response did not contain a results array.");
  const byUrl = new Map<string, InstagramAiClassification & { postUrl: string }>();
  for (const raw of parsed.results) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    if (typeof item.postUrl !== "string" || !bounded.some((candidate) => candidate.postUrl === item.postUrl)) continue;
    if (!["relevant", "maybe", "irrelevant"].includes(String(item.label))) continue;
    if (!["review", "skip"].includes(String(item.suggestedAction))) continue;
    const score = Number(item.score), confidence = Number(item.confidence);
    if (!Number.isFinite(score) || !Number.isFinite(confidence)) continue;
    byUrl.set(item.postUrl, {
      postUrl: item.postUrl,
      label: item.label as InstagramAiClassification["label"],
      score: Math.max(0, Math.min(100, Math.round(score))),
      confidence: Math.max(0, Math.min(100, Math.round(confidence))),
      reason: typeof item.reason === "string" ? item.reason.slice(0, 240) : "",
      suggestedAction: item.suggestedAction as InstagramAiClassification["suggestedAction"],
    });
  }
  return { configured: true, model, results: [...byUrl.values()] };
}
