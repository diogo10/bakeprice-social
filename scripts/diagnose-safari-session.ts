import { diagnoseSafariInstagramSession } from "../src/safari-session.js";

async function main() {
  console.log("[BakePrice] A abrir o Instagram no Safari existente...");
  console.log("[BakePrice] O diagnóstico só lê URL, título, estado de carregamento e presença do formulário de login.");
  try {
    const result = await diagnoseSafariInstagramSession();
    console.log("[BakePrice] Safari respondeu.");
    console.log(`[BakePrice] URL: ${result.url}`);
    console.log(`[BakePrice] Título: ${result.title || "(vazio)"}`);
    console.log(`[BakePrice] Estado do documento: ${result.readyState}`);
    console.log(`[BakePrice] Formulário de login visível: ${result.loginFormVisible ? "sim" : "não"}`);
    console.log(`[BakePrice] Sessão aparentemente autenticada: ${result.sessionLikelyAuthenticated ? "sim (heurística)" : "não / por confirmar"}`);
    console.log("[BakePrice] Nota: este resultado não confirma a identidade da conta nem lê cookies ou tokens.");
  } catch (error) {
    console.error("[BakePrice] Diagnóstico Safari falhou:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}

await main();
