export type InstagramAiClassification = {
  label: "relevant" | "maybe" | "irrelevant";
  score: number;
  confidence: number;
  reason: string;
  suggestedAction: "review" | "skip";
};

export type InstagramAiCandidate = { username: string; caption: string; postUrl: string };
type FetchLike = typeof fetch;

function assertLocalOllamaUrl(value: string): URL {
  const url = new URL(value);
  const localHosts = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
  if (url.protocol !== "http:" || !localHosts.has(url.hostname)) {
    throw new Error("Ollama must use a local HTTP endpoint (localhost or loopback IP). Remote endpoints are not allowed.");
  }
  return url;
}

export async function classifyInstagramCandidates(
  candidates: InstagramAiCandidate[],
  options: { baseUrl?: string; model?: string; fetchImpl?: FetchLike } = {},
): Promise<{ configured: boolean; model?: string; results: Array<InstagramAiClassification & { postUrl: string }> }> {
  const model = options.model || "qwen2.5:3b";
  if (candidates.length === 0) return { configured: Boolean(options.baseUrl), model, results: [] };
  if (!options.baseUrl) return { configured: false, model, results: [] };

  const baseUrl = assertLocalOllamaUrl(options.baseUrl).toString().replace(/\/$/, "");
  const fetchImpl = options.fetchImpl ?? fetch;
  const bounded = candidates.slice(0, 25).map((candidate) => ({
    username: candidate.username.slice(0, 30),
    caption: candidate.caption.slice(0, 1000),
    postUrl: candidate.postUrl,
  }));
  const response = await fetchImpl(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      model,
      stream: false,
      format: "json",
      options: { temperature: 0 },
      messages: [
        { role: "system", content: "Classifica publicações Instagram para o BakePrice, uma ferramenta de gestão de custos, fichas técnicas, preços e margens para pastelarias, confeitarias e pequenos negócios alimentares. Usa apenas username e legenda; não infiras factos não presentes. Fornecedores de embalagens, gráficas, eventos genéricos e publicidade sem relação direta são irrelevantes. Responde em JSON com a chave results, uma entrada por postUrl, campos label (relevant|maybe|irrelevant), score (0-100), confidence (0-100), reason (máximo 240 caracteres), suggestedAction (review|skip). Considera relevant oportunidades de conversa genuína com profissionais de pastelaria/confeitaria e conteúdos sobre produção, receitas, custos ou preços. maybe quando a legenda é vaga ou incompleta." },
        { role: "user", content: JSON.stringify({ candidates: bounded }) },
      ],
    }),
    signal: AbortSignal.timeout(90_000),
  });
  if (!response.ok) throw new Error(`Ollama classification failed (HTTP ${response.status}). Confirma se o Ollama está ativo e se o modelo "${model}" está instalado.`);
  const payload = await response.json() as { message?: { content?: string }; error?: string };
  if (payload.error) throw new Error(`Ollama: ${payload.error}`);
  const content = payload.message?.content;
  if (!content) throw new Error("Ollama returned an empty classification response.");
  const parsed = JSON.parse(content) as { results?: unknown };
  if (!Array.isArray(parsed.results)) throw new Error("Ollama response did not contain a results array.");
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
