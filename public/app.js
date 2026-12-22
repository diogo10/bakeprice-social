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
    output.textContent = lines.join("\\n");
  } catch (error) {
    output.textContent = error instanceof Error ? error.message : "Não foi possível consultar o Instagram.";
  } finally {
    overviewButton.disabled = false;
    overviewButton.textContent = "Atualizar dados do Instagram";
  }
});
