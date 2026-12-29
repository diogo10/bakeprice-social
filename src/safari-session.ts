import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export type SafariSessionDiagnostic = {
  url: string;
  title: string;
  readyState: string;
  loginFormVisible: boolean;
  sessionLikelyAuthenticated: boolean;
};

export function buildSafariSessionDiagnosticScript(waitSeconds = 8): string {
  const wait = Math.max(1, Math.min(20, Math.floor(waitSeconds)));
  const probe = "JSON.stringify({url:location.href,title:document.title,readyState:document.readyState,loginFormVisible:!!document.querySelector('input[name=\\\"username\\\"]')})";
  return `
tell application "Safari"
  activate
  if (count of windows) = 0 then
    make new document with properties {URL:"https://www.instagram.com/"}
  else
    tell front window
      set diagnosticTab to make new tab with properties {URL:"https://www.instagram.com/"}
      set current tab to diagnosticTab
    end tell
  end if
  delay ${wait}
  tell current tab of front window
    set diagnosticResult to do JavaScript "${probe}"
  end tell
  return diagnosticResult
end tell
`.trim();
}

export function parseSafariSessionDiagnostic(output: string): SafariSessionDiagnostic {
  const parsed = JSON.parse(output.trim()) as {
    url?: unknown;
    title?: unknown;
    readyState?: unknown;
    loginFormVisible?: unknown;
  };
  if (typeof parsed.url !== "string" || !/^https:\/\/(www\\.)?instagram\\.com\//.test(parsed.url)) {
    throw new Error("Safari não devolveu um URL válido do Instagram.");
  }
  const loginFormVisible = parsed.loginFormVisible === true;
  const loginRoute = /\/accounts\/login|\/challenge\//i.test(parsed.url);
  return {
    url: parsed.url,
    title: typeof parsed.title === "string" ? parsed.title : "",
    readyState: typeof parsed.readyState === "string" ? parsed.readyState : "unknown",
    loginFormVisible,
    // This is a conservative page-level heuristic, not proof of account identity.
    sessionLikelyAuthenticated: !loginFormVisible && !loginRoute,
  };
}

export async function diagnoseSafariInstagramSession(): Promise<SafariSessionDiagnostic> {
  if (process.platform !== "darwin") {
    throw new Error("O diagnóstico da sessão Safari só pode ser executado em macOS.");
  }
  try {
    const { stdout } = await execFileAsync(
      "osascript",
      ["-e", buildSafariSessionDiagnosticScript()],
      { timeout: 35_000, maxBuffer: 1024 * 1024 },
    );
    return parseSafariSessionDiagnostic(stdout);
  } catch (error) {
    const detail = error instanceof Error ? error.message : "erro desconhecido";
    if (/Not authorized to send Apple events|JavaScript from Apple Events|Allow JavaScript/i.test(detail)) {
      throw new Error("O macOS/Safari bloqueou a automação. No Safari, ativa Desenvolvimento > Permitir JavaScript a partir de Apple Events e volta a executar o diagnóstico.");
    }
    throw new Error(`Não foi possível ler a página no Safari: ${detail}`);
  }
}
