import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildEditorialDraft, buildWeeklyEditorialDrafts, buildWeeklyEditorialPlan, isoWeek } from "../src/editorial-planner.js";

const ideas = [
  { id: "pricing", priority: "high" as const, format: "Carrossel", angle: "precificação", hook: "Sabes quanto te sobra?", concept: "Calcula custos e margem.", rationale: "Tema central.", cta: "Guarda esta publicação." },
  { id: "demo", priority: "high" as const, format: "Reel", angle: "demonstração", hook: "Da receita ao preço.", concept: "Mostra uma ficha técnica.", rationale: "Demonstra o produto.", cta: "Experimenta o BakePrice." },
];

describe("editorial planner", () => {
  it("creates five slots across one ISO week with three feed posts and two stories", () => {
    const result = buildWeeklyEditorialPlan(ideas, "PT", "2026-W52");
    assert.equal(result.slots.length, 5);
    assert.equal(result.slots.filter((slot) => slot.channel === "feed").length, 3);
    assert.equal(result.slots.filter((slot) => slot.channel === "stories").length, 2);
    assert.ok(result.slots.every((slot) => slot.date >= "2026-12-21" && slot.date <= "2026-12-27"));
  });

  it("rejects malformed and impossible ISO weeks", () => {
    assert.throws(() => buildWeeklyEditorialPlan(ideas, "PT", "2026-52"), /ISO format/);
    assert.throws(() => buildWeeklyEditorialPlan(ideas, "PT", "2026-W54"), /between 01 and 53/);
    assert.throws(() => buildWeeklyEditorialPlan(ideas, "PT", "2021-W53"), /does not exist/);
  });

  it("generates localized, approval-gated drafts without publishing", () => {
    const result = buildWeeklyEditorialDrafts(ideas, "BR", "2026-W52");
    assert.equal(result.drafts.length, 5);
    assert.match(result.drafts[0]!.caption, /Sabes quanto te sobra\?/);
    assert.match(result.drafts[0]!.caption, /#Confeitaria/);
    assert.equal(result.approvalRequired, true);
    assert.equal(result.publicationEnabled, false);
    assert.ok(result.drafts.every((draft) => draft.status === "draft" && draft.approved === false));
  });

  it("formats a draft from a calendar slot", () => {
    const plan = buildWeeklyEditorialPlan(ideas, "PT", "2026-W52");
    const draft = buildEditorialDraft(plan.slots[0]!, "PT");
    assert.equal(draft.id, plan.slots[0]!.id);
    assert.match(draft.caption, /#Pastelaria/);
    assert.equal(draft.publicationEnabled, false);
  });

  it("calculates ISO week keys consistently", () => {
    assert.equal(isoWeek(new Date("2026-12-22T12:00:00Z")), "2026-W52");
  });
});
