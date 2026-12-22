const form = document.querySelector("#draft");

form?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const result = document.querySelector("#result");
  result.hidden = false;
  result.textContent = "A validar…";

  try {
    const response = await fetch("/api/drafts/validate", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-dashboard-password": document.querySelector("#password").value,
      },
      body: JSON.stringify({
        market: document.querySelector("#market").value,
        format: document.querySelector("#format").value,
        mediaUrl: document.querySelector("#media").value,
        caption: document.querySelector("#caption").value,
      }),
    });

    const data = await response.json();
    result.textContent = JSON.stringify(data, null, 2);
  } catch {
    result.textContent = "Não foi possível contactar o servidor.";
  }
});


const overviewButton = document.querySelector("#load-overview");

overviewButton?.addEventListener("click", async () => {
  const output = document.querySelector("#overview-result");
  const password = document.querySelector("#password")?.value;
  output.hidden = false;
  if (!password) {
    output.textContent = "Introduz primeiro a palavra-passe do painel no formulário abaixo.";
    return;
  }

  overviewButton.disabled = true;
  overviewButton.textContent = "A consultar Instagram…";
  output.textContent = "A carregar perfil e publicações recentes…";

  try {
    const response = await fetch("/api/instagram/overview", {
      headers: { "x-dashboard-password": password },
    });
    const body = await response.json();
    if (!response.ok || body.ok !== true) {
      throw new Error(body.error || `Pedido falhou (HTTP ${response.status}).`);
    }

    const overview = body.overview || {};
    const profile = overview.profile || {};
    const mediaResponse = overview.media || {};
    const media = Array.isArray(mediaResponse.data)
      ? mediaResponse.data
      : Array.isArray(mediaResponse.items)
        ? mediaResponse.items
        : [];

    const pick = (object, keys) => {
      for (const key of keys) {
        if (object && object[key] !== undefined && object[key] !== null) return object[key];
      }
      return "—";
    };

    const lines = [
      "INSTAGRAM — VISÃO GERAL (somente leitura)",
      "",
      `Utilizador: @${pick(profile, ["username", "name"])}`,
      `Seguidores: ${pick(profile, ["followers_count", "followers"])}`,
      `A seguir: ${pick(profile, ["follows_count", "following_count"])}`,
      `Publicações no perfil: ${pick(profile, ["media_count", "posts_count"])}`,
      "",
      `Publicações recentes recebidas: ${media.length}`,
      "",
    ];

    if (media.length) {
      media.forEach((item, index) => {
        lines.push(`${index + 1}. ${pick(item, ["caption", "text"]) }`);
        lines.push(`   Data: ${pick(item, ["timestamp", "created_time", "date"])}`);
        lines.push(`   Tipo: ${pick(item, ["media_type", "media_product_type"])}`);
        lines.push(`   Gostos: ${pick(item, ["like_count", "likes"])} · Comentários: ${pick(item, ["comments_count", "comments"])}`);
        lines.push(`   ID: ${pick(item, ["id"])}`);
        lines.push("");
      });
    } else {
      lines.push("A resposta não contém uma lista de publicações reconhecível.");
      lines.push("");
    }

    lines.push("Dados completos recebidos (JSON):");
    lines.push(JSON.stringify(overview, null, 2));
    output.textContent = lines.join("\n");
  } catch (error) {
    output.textContent = error instanceof Error ? error.message : "Não foi possível consultar o Instagram.";
  } finally {
    overviewButton.disabled = false;
    overviewButton.textContent = "Atualizar dados do Instagram";
  }
});


const analyticsButton = document.querySelector("#load-analytics");

analyticsButton?.addEventListener("click", async () => {
  const output = document.querySelector("#analytics-result");
  const password = document.querySelector("#password")?.value;
  output.hidden = false;
  if (!password) {
    output.textContent = "Introduz primeiro a palavra-passe do painel no formulário abaixo.";
    return;
  }

  analyticsButton.disabled = true;
  analyticsButton.textContent = "A analisar publicações…";
  output.textContent = "A calcular métricas das publicações recentes…";

  try {
    const response = await fetch("/api/instagram/analytics", {
      headers: { "x-dashboard-password": password },
    });
    const body = await response.json();
    if (!response.ok || body.ok !== true || body.readOnly !== true) {
      throw new Error(body.error || `Pedido falhou (HTTP ${response.status}).`);
    }

    const a = body.analytics;
    const number = (value) => value === null || value === undefined
      ? "Sem dados suficientes"
      : new Intl.NumberFormat("pt-PT", { maximumFractionDigits: 2 }).format(value);
    const lines = [
      "INSTAGRAM — ANÁLISE DAS PUBLICAÇÕES RECENTES",
      "",
      `Publicações analisadas: ${number(a.postCount)}`,
      `Publicações com métricas disponíveis: ${number(a.measuredPostCount)}`,
      `Seguidores atuais: ${number(a.followers)}`,
      "",
      `Gostos: ${number(a.totals.likes)}`,
      `Comentários: ${number(a.totals.comments)}`,
      `Interações: ${number(a.totals.interactions)}`,
      `Média de interações por publicação: ${number(a.averages.interactionsPerMeasuredPost)}`,
      `Taxa estimada de interação por publicação: ${number(a.engagementRatePerPost)}%`,
      "",
      "PUBLICAÇÕES COM MAIS INTERAÇÕES",
      ...a.topPosts.map((post, index) =>
        `${index + 1}. ${post.caption || post.id || "Publicação"} — ${number(post.interactions)} interações`
      ),
      "",
      "DISTRIBUIÇÃO POR FORMATO",
      ...Object.entries(a.mediaTypeCounts).map(([type, count]) => `${type}: ${count}`),
      "",
      "LIMITAÇÕES",
      ...a.limitations.map((item) => `• ${item}`),
    ];
    output.textContent = lines.join("\n");
  } catch (error) {
    output.textContent = error instanceof Error ? error.message : "Não foi possível gerar a análise.";
  } finally {
    analyticsButton.disabled = false;
    analyticsButton.textContent = "Gerar análise de desempenho";
  }
});


const recommendationsButton = document.querySelector("#load-recommendations");

recommendationsButton?.addEventListener("click", async () => {
  const output = document.querySelector("#recommendations-result");
  const password = document.querySelector("#password")?.value;
  const market = document.querySelector("#recommendation-market")?.value || "PT";
  output.hidden = false;
  if (!password) {
    output.textContent = "Introduz primeiro a palavra-passe do painel no formulário abaixo.";
    return;
  }

  recommendationsButton.disabled = true;
  recommendationsButton.textContent = "A criar recomendações…";
  output.textContent = "A analisar os dados recentes e a preparar ideias…";

  try {
    const response = await fetch(`/api/instagram/recommendations?market=${encodeURIComponent(market)}`, {
      headers: { "x-dashboard-password": password },
    });
    const body = await response.json();
    if (!response.ok || body.ok !== true || body.readOnly !== true) {
      throw new Error(body.error || `Pedido falhou (HTTP ${response.status}).`);
    }

    const result = body.recommendations;
    const lines = [
      `RECOMENDAÇÕES DE CONTEÚDO — ${result.market === "BR" ? "BRASIL" : "PORTUGAL"}`,
      "",
      `Confiança da amostra: ${result.evidence}`,
      result.evidenceText,
      `Publicações analisadas: ${result.sample.postCount} · Com métricas: ${result.sample.measuredPostCount}`,
      "",
      ...result.recommendations.flatMap((idea, index) => [
        `${index + 1}. [${idea.priority.toUpperCase()}] ${idea.angle} — ${idea.format}`,
        `Gancho: ${idea.hook}`,
        `Ideia: ${idea.concept}`,
        `Porquê: ${idea.rationale}`,
        `CTA: ${idea.cta}`,
        "",
      ]),
      "PLANO DE TESTE",
      ...result.testingPlan.map((item) => `• ${item}`),
      "",
      "LIMITAÇÕES",
      ...result.limitations.map((item) => `• ${item}`),
    ];
    output.textContent = lines.join("\n");
  } catch (error) {
    output.textContent = error instanceof Error ? error.message : "Não foi possível gerar recomendações.";
  } finally {
    recommendationsButton.disabled = false;
    recommendationsButton.textContent = "Gerar recomendações de conteúdo";
  }
});
