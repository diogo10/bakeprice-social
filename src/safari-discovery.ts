import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export type SafariDiscoveredPost = {
  username: string;
  postUrl: string;
  caption: string;
};

export function buildSafariVisiblePostsScript(maxItems = 25): string {
  const limit = Math.max(1, Math.min(50, Math.floor(maxItems)));
  const probe = `JSON.stringify((() => {
    const links = Array.from(document.querySelectorAll('a[href*="/p/"],a[href*="/reel/"],a[href*="/tv/"]'));
    const seen = new Set();
    const posts = [];
    for (const link of links) {
      const url = new URL(link.href, location.href);
      if (url.hostname !== "www.instagram.com" && url.hostname !== "instagram.com") continue;
      const match = url.pathname.match(/^\\/(p|reel|tv)\\/([A-Za-z0-9_-]+)\\/?$/);
      if (!match) continue;
      const canonical = "https://www.instagram.com/" + match[1] + "/" + match[2] + "/";
      if (seen.has(canonical)) continue;
      seen.add(canonical);
      const article = link.closest("article");
      const text = (article?.innerText || "").replace(/\\s+/g, " ").trim();
      const userLink = article?.querySelector('a[href^="/"][href*="/"]');
      const username = (userLink?.getAttribute("href") || "").split("/").filter(Boolean)[0] || "";
      posts.push({ username, postUrl: canonical, caption: text.slice(0, 1000) });
      if (posts.length >= ${limit}) break;
    }
    return { url: location.href, posts };
  })())`;
  return `
tell application "Safari"
  activate
  if (count of windows) = 0 then error "Safari não tem janela aberta."
  set targetTab to missing value
  repeat with safariWindow in windows
    repeat with safariTab in tabs of safariWindow
      set tabURL to URL of safariTab
      if tabURL contains "instagram.com" then
        set targetTab to safariTab
        exit repeat
      end if
    end repeat
    if targetTab is not missing value then exit repeat
  end repeat
  if targetTab is missing value then error "Não foi encontrado nenhum separador do Instagram nas janelas do Safari. Abre o Instagram no Safari e tenta novamente."
  set discoveryResult to do JavaScript "${probe.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}" in targetTab
  return discoveryResult
end tell
`.trim();
}

export function parseSafariVisiblePosts(output: string): SafariDiscoveredPost[] {
  const parsed = JSON.parse(output.trim()) as { url?: unknown; posts?: unknown };
  if (typeof parsed.url !== "string" || !/^https:\/\/(www\.)?instagram\.com\//.test(parsed.url)) {
    throw new Error("O Safari não está numa página do Instagram.");
  }
  if (!Array.isArray(parsed.posts)) return [];
  const posts: SafariDiscoveredPost[] = [];
  const seen = new Set<string>();
  for (const raw of parsed.posts) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    if (typeof item.postUrl !== "string" || typeof item.username !== "string") continue;
    const url = new URL(item.postUrl);
    if (!["instagram.com", "www.instagram.com"].includes(url.hostname)
      || !/^\/(p|reel|tv)\/[A-Za-z0-9_-]+\/$/.test(url.pathname)
      || seen.has(item.postUrl)) continue;
    seen.add(item.postUrl);
    posts.push({
      username: item.username.replace(/[^A-Za-z0-9._]/g, "").slice(0, 30),
      postUrl: item.postUrl,
      caption: typeof item.caption === "string" ? item.caption.slice(0, 1000) : "",
    });
  }
  return posts;
}

export async function discoverVisibleInstagramPosts(maxItems = 25): Promise<SafariDiscoveredPost[]> {
  if (process.platform !== "darwin") throw new Error("A descoberta no Safari só está disponível em macOS.");
  try {
    const { stdout } = await execFileAsync("osascript", ["-e", buildSafariVisiblePostsScript(maxItems)], {
      timeout: 25_000, maxBuffer: 2 * 1024 * 1024,
    });
    return parseSafariVisiblePosts(stdout);
  } catch (error) {
    const detail = error instanceof Error ? error.message : "erro desconhecido";
    if (/Not authorized|JavaScript from Apple Events|Allow JavaScript/i.test(detail)) {
      throw new Error("O Safari bloqueou a leitura. Ativa Desenvolvimento > Permitir JavaScript a partir de Apple Events.");
    }
    throw new Error(`Não foi possível recolher os links visíveis no Safari: ${detail}`);
  }
}
