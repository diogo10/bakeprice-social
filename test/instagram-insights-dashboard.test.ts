import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";
import { describe, it } from "node:test";

async function load(fetchMock: typeof fetch) {
  const ids = ["draft","password","load-comparison","comparison-result","capture-snapshot","load-history","history-result"];
  const elements = new Map<string, any>();
  for (const id of ids) elements.set(id, {
    value: id === "password" ? "dashboard-test" : "",
    hidden: true, disabled: false, textContent: "",
    listeners: {} as Record<string, (event?: any) => any>,
    addEventListener(type: string, callback: (event?: any) => any) { this.listeners[type] = callback; },
  });
  const document = { querySelector(selector: string) { return elements.get(selector.replace(/^#/, "")) ?? null; } };
  const source = await readFile(new URL("../public/app.js", import.meta.url), "utf8");
  runInNewContext(source, { document, fetch: fetchMock, console, Intl, JSON, encodeURIComponent });
  return elements;
}
describe("dashboard Instagram insights controls", () => {
  it("requests and renders format/theme comparison", async () => {
    let url = "";
    const elements = await load((async (input: any) => {
      url = String(input);
      return new Response(JSON.stringify({ ok: true, readOnly: true, comparison: {
        mediaTypePerformance: [{ mediaType: "VIDEO", averageInteractions: 12, measuredPostCount: 2, postCount: 2 }],
        themePerformance: [{ theme: "custos", averageInteractions: 8, measuredPostCount: 1, postCount: 1 }],
        limitations: ["Amostra limitada."],
      } }), { status: 200 });
    }) as typeof fetch);
    await elements.get("load-comparison").listeners.click();
    assert.equal(url, "/api/instagram/performance-comparison");
    assert.match(elements.get("comparison-result").textContent, /VIDEO/);
    assert.match(elements.get("comparison-result").textContent, /custos/);
    assert.match(elements.get("comparison-result").textContent, /Amostra limitada/);
  });

  it("captures a weekly snapshot and reports duplicate protection", async () => {
    const elements = await load((async () => new Response(JSON.stringify({
      ok: true, created: false, snapshot: { week: "2026-W52" },
    }), { status: 200 })) as typeof fetch);
    await elements.get("capture-snapshot").listeners.click();
    assert.match(elements.get("history-result").textContent, /não foi criado um duplicado/);
  });

  it("renders history and week-over-week change", async () => {
    const elements = await load((async () => new Response(JSON.stringify({
      ok: true, history: {
        snapshotCount: 2, current: { week: "2026-W52", totals: { interactions: 20 } },
        previous: { week: "2026-W51" },
        changes: { interactions: { absolute: 5, percent: 33.3 } },
      },
    }), { status: 200 })) as typeof fetch);
    await elements.get("load-history").listeners.click();
    assert.match(elements.get("history-result").textContent, /2026-W52/);
    assert.match(elements.get("history-result").textContent, /33.3%/);
  });

  it("does not call insights endpoints without the dashboard password", async () => {
    let called = false;
    const elements = await load((async () => { called = true; return new Response("{}"); }) as typeof fetch);
    elements.get("password").value = "";
    await elements.get("load-comparison").listeners.click();
    assert.equal(called, false);
    assert.match(elements.get("comparison-result").textContent, /palavra-passe/);
  });
});
