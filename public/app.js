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
