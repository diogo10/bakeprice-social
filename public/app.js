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


const comparisonButton = document.querySelector("#load-comparison");
comparisonButton?.addEventListener("click", async () => {
  const output = document.querySelector("#comparison-result");
  const password = document.querySelector("#password")?.value;
  output.hidden = false;
  if (!password) { output.textContent = "Introduz primeiro a palavra-passe do painel."; return; }
  comparisonButton.disabled = true;
  output.textContent = "A comparar formatos e temas…";
  try {
    const response = await fetch("/api/instagram/performance-comparison", {
      headers: { "x-dashboard-password": password },
    });
    const body = await response.json();
    if (!response.ok || body.ok !== true || body.readOnly !== true) throw new Error(body.error || "Falha na comparação.");
    const c = body.comparison;
    const lines = ["COMPARAÇÃO DE FORMATOS", "", ...c.mediaTypePerformance.map(x =>
      `${x.mediaType}: ${x.averageInteractions === null ? "sem métricas" : x.averageInteractions.toFixed(1) + " interações médias"} (${x.measuredPostCount}/${x.postCount} publicações)`
    ), "", "TEMAS DAS LEGENDAS", "", ...c.themePerformance.map(x =>
      `${x.theme}: ${x.averageInteractions === null ? "sem métricas" : x.averageInteractions.toFixed(1) + " interações médias"} (${x.measuredPostCount}/${x.postCount} publicações)`
    ), "", "LIMITAÇÕES", ...c.limitations.map(x => "• " + x)];
    output.textContent = lines.join("\\n");
  } catch (error) { output.textContent = error instanceof Error ? error.message : "Falha na comparação."; }
  finally { comparisonButton.disabled = false; }
});

const captureButton = document.querySelector("#capture-snapshot");
captureButton?.addEventListener("click", async () => {
  const output = document.querySelector("#history-result");
  const password = document.querySelector("#password")?.value;
  output.hidden = false;
  if (!password) { output.textContent = "Introduz primeiro a palavra-passe do painel."; return; }
  captureButton.disabled = true;
  try {
    const response = await fetch("/api/instagram/snapshots/capture", {
      method: "POST", headers: { "x-dashboard-password": password },
    });
    const body = await response.json();
    if (!response.ok || body.ok !== true) throw new Error(body.error || "Falha ao guardar snapshot.");
    output.textContent = body.created
      ? `Snapshot semanal guardado: ${body.snapshot.week}.`
      : `Já existe um snapshot para ${body.snapshot.week}; não foi criado um duplicado.`;
  } catch (error) { output.textContent = error instanceof Error ? error.message : "Falha ao guardar snapshot."; }
  finally { captureButton.disabled = false; }
});

const historyButton = document.querySelector("#load-history");
historyButton?.addEventListener("click", async () => {
  const output = document.querySelector("#history-result");
  const password = document.querySelector("#password")?.value;
  output.hidden = false;
  if (!password) { output.textContent = "Introduz primeiro a palavra-passe do painel."; return; }
  historyButton.disabled = true;
  try {
    const response = await fetch("/api/instagram/snapshots", {
      headers: { "x-dashboard-password": password },
    });
    const body = await response.json();
    if (!response.ok || body.ok !== true) throw new Error(body.error || "Falha ao consultar histórico.");
    const h = body.history;
    const lines = ["HISTÓRICO SEMANAL", "", `Snapshots guardados: ${h.snapshotCount}`];
    if (h.current) lines.push(`Semana atual: ${h.current.week}`, `Interações: ${h.current.totals.interactions}`);
    if (h.previous) lines.push(`Semana anterior: ${h.previous.week}`);
    if (h.changes) lines.push(`Variação de interações: ${h.changes.interactions.absolute >= 0 ? "+" : ""}${h.changes.interactions.absolute} (${h.changes.interactions.percent === null ? "base anterior zero" : h.changes.interactions.percent.toFixed(1) + "%"})`);
    else lines.push("A comparação semanal ficará disponível após guardar snapshots de duas semanas diferentes.");
    output.textContent = lines.join("\\n");
  } catch (error) { output.textContent = error instanceof Error ? error.message : "Falha ao consultar histórico."; }
  finally { historyButton.disabled = false; }
});


const editorialButton = document.querySelector("#generate-editorial");
editorialButton?.addEventListener("click", async () => {
  const output = document.querySelector("#editorial-result");
  const password = document.querySelector("#password")?.value;
  const market = document.querySelector("#editorial-market")?.value || "PT";
  const week = document.querySelector("#editorial-week")?.value.trim();
  output.hidden = false;
  if (!password) { output.textContent = "Introduz primeiro a palavra-passe do painel."; return; }
  if (week && !/^\\d{4}-W\\d{2}$/.test(week)) { output.textContent = "A semana deve usar o formato YYYY-Www, por exemplo 2026-W52."; return; }
  editorialButton.disabled = true;
  editorialButton.textContent = "A preparar calendário…";
  output.textContent = "A consultar métricas recentes e a gerar rascunhos…";
  try {
    const query = new URLSearchParams({ market });
    if (week) query.set("week", week);
    const response = await fetch(`/api/editorial/plan?${query}`, {
      headers: { "x-dashboard-password": password },
    });
    const body = await response.json();
    if (!response.ok || body.ok !== true || body.readOnly !== true) throw new Error(body.error || "Não foi possível gerar o calendário.");
    const plan = body.plan;
    generatedEditorialDrafts = plan.drafts;
    document.querySelector("#save-editorial-drafts").disabled = false;
    const lines = [
      `CALENDÁRIO EDITORIAL — ${market === "BR" ? "BRASIL" : "PORTUGAL"} — ${plan.week}`,
      body.evidence ? `Confiança dos dados: ${body.evidence}` : "",
      plan.evidenceNote,
      "",
      ...plan.drafts.flatMap((draft) => [
        `${draft.date} · ${draft.channel === "feed" ? "FEED" : "STORIES"} · ${draft.format} · ${draft.theme}`,
        draft.caption,
        "Estado: RASCUNHO — aprovação necessária; publicação desativada.",
        "",
      ]),
      "LIMITAÇÕES",
      ...(body.limitations || []).map((item) => "• " + item),
    ];
    output.textContent = lines.filter(Boolean).join("\\n");
  } catch (error) {
    output.textContent = error instanceof Error ? error.message : "Falha ao gerar calendário editorial.";
  } finally {
    editorialButton.disabled = false;
    editorialButton.textContent = "Gerar calendário e rascunhos";
  }
});


// Editorial draft persistence and management (SQLite-backed local workspace).
let generatedEditorialDrafts = [];

function editorialHeaders() {
  return {
    "content-type": "application/json",
    "x-dashboard-password": document.querySelector("#password")?.value || "",
  };
}

function editorialStatus(message, isError = false) {
  const output = document.querySelector("#editorial-library-status");
  output.hidden = false;
  output.textContent = message;
  output.dataset.state = isError ? "error" : "success";
}

function currentDraftFilters() {
  const market = document.querySelector("#drafts-market").value;
  const week = document.querySelector("#drafts-week").value.trim();
  return { market, week };
}

let selectedEditorialDraft = null;

async function refreshEditorialDrafts() {
  const password = document.querySelector("#password")?.value;
  if (!password) { editorialStatus("Introduz primeiro a palavra-passe do painel.", true); return; }
  const { market, week } = currentDraftFilters();
  const query = new URLSearchParams({ market });
  if (week) query.set("week", week);
  const list = document.querySelector("#editorial-drafts-list");
  list.textContent = "A carregar rascunhos…";
  try {
    const response = await fetch(`/api/editorial/drafts?${query}`, {
      headers: { "x-dashboard-password": password },
    });
    const body = await response.json();
    if (!response.ok || body.ok !== true) throw new Error(body.error || "Falha ao carregar rascunhos.");
    list.replaceChildren();
    if (!body.drafts.length) {
      list.textContent = "Ainda não existem rascunhos guardados para estes filtros.";
      return;
    }
    for (const draft of body.drafts) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "draft-list-item";
      button.textContent = `${draft.date} · ${draft.channel.toUpperCase()} · ${draft.status.toUpperCase()} · ${draft.theme}`;
      button.addEventListener("click", () => selectEditorialDraft(draft));
      list.append(button);
    }
    editorialStatus(`${body.drafts.length} rascunho(s) encontrado(s) em SQLite.`);
  } catch (error) {
    list.textContent = "";
    editorialStatus(error instanceof Error ? error.message : "Falha ao carregar biblioteca.", true);
  }
}

function selectEditorialDraft(draft) {
  selectedEditorialDraft = draft;
  document.querySelector("#editorial-draft-detail").hidden = false;
  document.querySelector("#selected-draft-title").textContent =
    `${draft.date} · ${draft.market} · ${draft.theme} · ${draft.status.toUpperCase()}`;
  document.querySelector("#selected-draft-caption").value = draft.caption;
  document.querySelector("#selected-draft-caption").disabled = draft.status === "approved";
  document.querySelector("#save-draft-edit").disabled = draft.status === "approved";
  document.querySelector("#approve-draft").disabled = draft.status === "approved";
  document.querySelector("#reject-draft").disabled = draft.status === "approved";
  document.querySelector("#editorial-draft-history").hidden = true;
}

document.querySelector("#save-editorial-drafts")?.addEventListener("click", async () => {
  const password = document.querySelector("#password")?.value;
  if (!password) { editorialStatus("Introduz primeiro a palavra-passe do painel.", true); return; }
  if (!generatedEditorialDrafts.length) { editorialStatus("Gera primeiro um calendário.", true); return; }
  const market = document.querySelector("#editorial-market").value;
  const week = generatedEditorialDrafts[0].id.split("-").slice(0, 2).join("-");
  const button = document.querySelector("#save-editorial-drafts");
  button.disabled = true;
  try {
    const response = await fetch("/api/editorial/drafts", {
      method: "POST",
      headers: editorialHeaders(),
      body: JSON.stringify({ market, week, drafts: generatedEditorialDrafts }),
    });
    const body = await response.json();
    if (!response.ok || body.ok !== true) throw new Error(body.error || "Não foi possível guardar os rascunhos.");
    editorialStatus(`${body.drafts.length} rascunhos guardados/confirmados em SQLite. Nada foi publicado.`);
    document.querySelector("#drafts-market").value = market;
    document.querySelector("#drafts-week").value = week;
    await refreshEditorialDrafts();
  } catch (error) {
    editorialStatus(error instanceof Error ? error.message : "Falha ao guardar.", true);
  } finally { button.disabled = false; }
});

document.querySelector("#refresh-editorial-drafts")?.addEventListener("click", refreshEditorialDrafts);

document.querySelector("#save-draft-edit")?.addEventListener("click", async () => {
  if (!selectedEditorialDraft) return;
  try {
    const response = await fetch(`/api/editorial/drafts/${encodeURIComponent(selectedEditorialDraft.id)}`, {
      method: "PUT", headers: editorialHeaders(),
      body: JSON.stringify({ caption: document.querySelector("#selected-draft-caption").value }),
    });
    const body = await response.json();
    if (!response.ok || body.ok !== true) throw new Error(body.error || "Edição recusada.");
    selectEditorialDraft(body.draft);
    editorialStatus("Edição guardada e histórico atualizado.");
    await refreshEditorialDrafts();
  } catch (error) { editorialStatus(error instanceof Error ? error.message : "Falha ao editar.", true); }
});

async function decideEditorialDraft(decision) {
  if (!selectedEditorialDraft) return;
  const note = decision === "reject" ? window.prompt("Motivo da rejeição (opcional):") : "";
  if (decision === "reject" && note === null) return;
  try {
    const response = await fetch(`/api/editorial/drafts/${encodeURIComponent(selectedEditorialDraft.id)}/${decision}`, {
      method: "POST", headers: editorialHeaders(), body: JSON.stringify({ note: note || "" }),
    });
    const body = await response.json();
    if (!response.ok || body.ok !== true) throw new Error(body.error || "Decisão recusada.");
    selectEditorialDraft(body.draft);
    editorialStatus(decision === "approve"
      ? "Aprovado localmente. Continua sem publicação no Instagram."
      : "Rejeição registada. Podes rever e editar o rascunho.");
    await refreshEditorialDrafts();
  } catch (error) { editorialStatus(error instanceof Error ? error.message : "Falha ao registar decisão.", true); }
}

document.querySelector("#approve-draft")?.addEventListener("click", () => decideEditorialDraft("approve"));
document.querySelector("#reject-draft")?.addEventListener("click", () => decideEditorialDraft("reject"));

document.querySelector("#show-draft-history")?.addEventListener("click", async () => {
  if (!selectedEditorialDraft) return;
  const output = document.querySelector("#editorial-draft-history");
  output.hidden = false;
  output.textContent = "A consultar histórico…";
  try {
    const response = await fetch(`/api/editorial/drafts/${encodeURIComponent(selectedEditorialDraft.id)}/history`, {
      headers: { "x-dashboard-password": document.querySelector("#password").value },
    });
    const body = await response.json();
    if (!response.ok || body.ok !== true) throw new Error(body.error || "Falha ao consultar histórico.");
    output.textContent = body.events.map(event =>
      `${event.createdAt} · ${event.action.toUpperCase()}${event.note ? " · " + event.note : ""}${event.previousCaption ? "\\nAnterior: " + event.previousCaption : ""}${event.newCaption ? "\\nNovo: " + event.newCaption : ""}`
    ).join("\\n\\n") || "Sem eventos.";
  } catch (error) { output.textContent = error instanceof Error ? error.message : "Falha ao consultar histórico."; }
});


// Manual Instagram engagement queue. All Instagram interactions remain human-operated.
const engagementStatus = document.querySelector("#engagement-status");
function showEngagementStatus(message, isError = false) {
  engagementStatus.hidden = false;
  engagementStatus.textContent = message;
  engagementStatus.dataset.state = isError ? "error" : "success";
}
function engagementHeaders(json = false) {
  const headers = { "x-dashboard-password": document.querySelector("#password")?.value || "" };
  if (json) headers["content-type"] = "application/json";
  return headers;
}
async function refreshEngagementQueue() {
  const list = document.querySelector("#engagement-queue");
  const password = document.querySelector("#password")?.value;
  if (!password) { showEngagementStatus("Introduz primeiro a palavra-passe do painel.", true); return; }
  list.textContent = "A carregar fila…";
  try {
    const response = await fetch("/api/instagram/engagement/queue", { headers: engagementHeaders() });
    const body = await response.json();
    if (!response.ok || body.ok !== true) throw new Error(body.error || "Falha ao carregar fila.");
    list.replaceChildren();
    if (!body.items.length) { list.textContent = "Ainda não existem publicações na fila."; return; }
    for (const item of body.items) {
      const card = document.createElement("article");
      card.className = "panel";
      const heading = document.createElement("strong");
      heading.textContent = "@" + item.username + " · " + item.status.toUpperCase();
      const link = document.createElement("a");
      link.href = item.postUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "Abrir publicação no Instagram";
      const note = document.createElement("p");
      note.className = "muted";
      note.textContent = item.note || "";
      card.append(heading, document.createElement("br"), link, note);
      for (const [status, label] of [["reviewed", "Revista"], ["liked", "Like feito manualmente"], ["skipped", "Ignorar"]]) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = label;
        button.addEventListener("click", async () => {
          try {
            const update = await fetch("/api/instagram/engagement/queue/" + encodeURIComponent(item.id), {
              method: "PATCH", headers: engagementHeaders(true), body: JSON.stringify({ status }),
            });
            const result = await update.json();
            if (!update.ok || result.ok !== true) throw new Error(result.error || "Falha ao atualizar.");
            await refreshEngagementQueue();
          } catch (error) { showEngagementStatus(error instanceof Error ? error.message : "Falha ao atualizar fila.", true); }
        });
        card.append(button);
      }
      list.append(card);
    }
    showEngagementStatus(body.items.length + " publicação(ões) na fila local.");
  } catch (error) {
    list.textContent = "";
    showEngagementStatus(error instanceof Error ? error.message : "Falha ao carregar fila.", true);
  }
}
document.querySelector("#open-instagram-safari")?.addEventListener("click", async (event) => {
  const button = event.currentTarget;
  const password = document.querySelector("#password")?.value?.trim() || "";
  console.info("[BakePrice] Instagram Safari: click recebido.");

  if (!password) {
    console.warn("[BakePrice] Instagram Safari: pedido cancelado — palavra-passe do painel em falta.");
    showEngagementStatus("Introduz primeiro a palavra-passe do painel, na secção «Área de preparação de conteúdos», e tenta novamente.", true);
    document.querySelector("#password")?.focus();
    return;
  }

  button.disabled = true;
  console.info("[BakePrice] Instagram Safari: a enviar pedido para /api/instagram/engagement/safari/open.");
  try {
    const response = await fetch("/api/instagram/engagement/safari/open", { method: "POST", headers: engagementHeaders() });
    const body = await response.json().catch(() => ({}));
    console.info("[BakePrice] Instagram Safari: resposta recebida.", { status: response.status, ok: response.ok, body });
    if (!response.ok || body.ok !== true) throw new Error(body.error || `Pedido recusado (HTTP ${response.status}).`);
    console.info("[BakePrice] Instagram Safari: pedido concluído com sucesso.");
    showEngagementStatus("Safari aberto. Usa a tua sessão normal e copia os URLs das publicações que queres rever.");
  } catch (error) {
    console.error("[BakePrice] Instagram Safari: falha ao abrir o Safari.", error);
    showEngagementStatus(error instanceof Error ? error.message : "Falha ao abrir Safari.", true);
  } finally {
    button.disabled = false;
  }
});

function renderSafariDiscovery(posts) {
  const output = document.querySelector("#safari-discovery-results");
  output.replaceChildren();
  if (!posts.length) {
    output.textContent = "Não foram encontrados links de publicações visíveis. Abre o feed ou um perfil no Safari, faz scroll manualmente e tenta novamente.";
    return;
  }
  for (const post of posts) {
    const card = document.createElement("article");
    card.className = "draft-list-item";
    const heading = document.createElement("strong");
    heading.textContent = post.username ? "@" + post.username : "Publicação Instagram";
    const details = document.createElement("p");
    details.textContent = post.caption || "Legenda não disponível (o texto visível parece ser metadados da interface).";
    const relevance = document.createElement("p");
    relevance.textContent = "Relevância heurística: " + post.relevance.score + "/100" +
      (post.relevance.matchedTopics.length ? " · " + post.relevance.matchedTopics.join(", ") : " · sem temas reconhecidos") +
      (post.relevance.excludedSignals?.length ? " · sinais negativos: " + post.relevance.excludedSignals.join(", ") : "");
    const ai = document.createElement("p");
    if (post.aiClassification) {
      const result = post.aiClassification;
      ai.textContent = "IA: " + result.label + " · " + result.score + "/100 · confiança " + result.confidence + "/100 · " + result.reason;
    } else if (post.aiStatus === "filtered_by_heuristic") {
      ai.textContent = "IA: não analisada (filtrada pela heurística inicial).";
    } else {
      ai.textContent = "IA: não configurada ou resultado indisponível.";
    }
    const link = document.createElement("a");
    link.href = post.postUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = post.postUrl;
    const add = document.createElement("button");
    add.type = "button";
    add.textContent = "Adicionar à fila";
    add.addEventListener("click", async () => {
      try {
        const response = await fetch("/api/instagram/engagement/queue", {
          method: "POST",
          headers: engagementHeaders(true),
          body: JSON.stringify({
            username: post.username || "unknown",
            postUrl: post.postUrl,
            note: ("Descoberta no Safari · heurística " + post.relevance.score + "/100" + (post.aiClassification ? " · IA " + post.aiClassification.label + " " + post.aiClassification.score + "/100: " + post.aiClassification.reason : "")).slice(0, 500),
          }),
        });
        const body = await response.json();
        if (!response.ok || body.ok !== true) throw new Error(typeof body.error === "string" ? body.error : "Falha ao adicionar.");
        add.disabled = true;
        add.textContent = "Na fila";
        await refreshEngagementQueue();
      } catch (error) {
        showEngagementStatus(error instanceof Error ? error.message : "Falha ao adicionar à fila.", true);
      }
    });
    card.append(heading, details, relevance, ai, link, add);
    output.append(card);
  }
}

document.querySelector("#discover-instagram-posts")?.addEventListener("click", async (event) => {
  const button = event.currentTarget;
  const password = document.querySelector("#password")?.value?.trim() || "";
  const output = document.querySelector("#safari-discovery-results");
  const loading = document.querySelector("#safari-discovery-loading");
  const loadingText = document.querySelector("#safari-discovery-loading-text");
  const elapsedText = document.querySelector("#safari-discovery-elapsed");
  output.hidden = false;
  if (!password) {
    showEngagementStatus("Introduz primeiro a palavra-passe do painel.", true);
    document.querySelector("#password")?.focus();
    return;
  }
  button.disabled = true;
  button.textContent = "A analisar publicações…";
  loading.hidden = false;
  loadingText.textContent = "A ler as publicações visíveis no Safari e a iniciar o Nemotron…";
  elapsedText.textContent = "Tempo decorrido: 0 s";
  output.replaceChildren();
  const startedAt = Date.now();
  let seconds = 0;
  const progressTimer = setInterval(() => {
    seconds = Math.floor((Date.now() - startedAt) / 1000);
    elapsedText.textContent = "Tempo decorrido: " + seconds + " s";
    if (seconds >= 30) {
      loadingText.textContent = "O Nemotron ainda está a analisar. A chamada continua ativa; não feches esta página.";
    } else if (seconds >= 10) {
      loadingText.textContent = "A aguardar a resposta do Nemotron através do OpenCode…";
    }
  }, 1000);
  console.info("[BakePrice] Safari discovery: a pedir links visíveis.");
  try {
    const response = await fetch("/api/instagram/engagement/safari/discover", {
      method: "POST",
      headers: engagementHeaders(true),
      body: JSON.stringify({ maxItems: 25 }),
    });
    const body = await response.json();
    if (!response.ok || body.ok !== true || body.readOnly !== true) throw new Error(body.error || `Falha na descoberta (HTTP ${response.status}).`);
    renderSafariDiscovery(body.posts || []);
    showEngagementStatus((body.posts || []).length + " publicação(ões) visíveis encontradas. " + (body.ai?.configured ? "IA classificou " + body.ai.classified + " de " + body.ai.eligible + " candidatas. " + (body.ai.autoQueued || 0) + " relevante(s) adicionada(s) automaticamente à fila." + ((body.ai.alreadyQueued || 0) ? " " + body.ai.alreadyQueued + " já estavam na fila." : "") + " As classificações maybe ficam para revisão manual." : "IA não configurada; a heurística local foi aplicada. Nenhuma publicação foi adicionada automaticamente."));
    console.info("[BakePrice] Safari discovery: resultados recebidos.", { count: (body.posts || []).length, classified: body.ai?.classified ?? 0, elapsedSeconds: seconds });
  } catch (error) {
    output.textContent = "";
    showEngagementStatus(error instanceof Error ? error.message : "Falha na descoberta.", true);
    console.error("[BakePrice] Safari discovery falhou.", error);
  } finally {
    clearInterval(progressTimer);
    loading.hidden = true;
    button.disabled = false;
    button.textContent = "Encontrar publicações visíveis no Safari";
  }
});

document.querySelector("#add-engagement-item")?.addEventListener("click", async () => {
  const username = document.querySelector("#engagement-username").value.trim();
  const postUrl = document.querySelector("#engagement-post-url").value.trim();
  const note = document.querySelector("#engagement-note").value.trim();
  try {
    const response = await fetch("/api/instagram/engagement/queue", {
      method: "POST", headers: engagementHeaders(true), body: JSON.stringify({ username, postUrl, note }),
    });
    const body = await response.json();
    if (!response.ok || body.ok !== true) throw new Error(typeof body.error === "string" ? body.error : "Verifica o utilizador e o URL da publicação.");
    document.querySelector("#engagement-post-url").value = "";
    document.querySelector("#engagement-note").value = "";
    showEngagementStatus("Publicação guardada na fila local. Não foi executada qualquer ação no Instagram.");
    await refreshEngagementQueue();
  } catch (error) { showEngagementStatus(error instanceof Error ? error.message : "Falha ao adicionar publicação.", true); }
});
document.querySelector("#refresh-engagement-queue")?.addEventListener("click", refreshEngagementQueue);
