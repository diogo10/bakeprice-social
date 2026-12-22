import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFile } from "node:fs/promises";

describe("editorial dashboard", () => {
  it("exposes market/week controls and the calendar output", async () => {
    const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
    assert.match(html, /id="editorial-market"/);
    assert.match(html, /id="editorial-week"/);
    assert.match(html, /id="generate-editorial"/);
    assert.match(html, /id="editorial-result"/);
    assert.match(html, /não publica nem agenda conteúdo/i);
  });

  it("calls the authenticated editorial endpoint and keeps approval explicit", async () => {
    const js = await readFile(new URL("../public/app.js", import.meta.url), "utf8");
    assert.match(js, /\/api\/editorial\/plan\?/);
    assert.match(js, /x-dashboard-password/);
    assert.match(js, /aprovação necessária; publicação desativada/i);
    assert.match(js, /YYYY-Www/);
  });
});
