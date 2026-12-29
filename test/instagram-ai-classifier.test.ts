import test from "node:test";
import assert from "node:assert/strict";
import { classifyInstagramCandidates, DEFAULT_OPENCODE_MODEL } from "../src/instagram-ai-classifier.js";

const candidates = [
  { username: "dan_doce", caption: "A mesa da virada já tem lugar reservado para a sobremesa?", postUrl: "https://www.instagram.com/p/ABC123/" },
];
const validResult = { results: [{
  postUrl: candidates[0]!.postUrl, label: "relevant", score: 88, confidence: 91,
  reason: "Legenda menciona sobremesa.", suggestedAction: "review",
}] };

test("AI classification remains disabled unless explicitly enabled", async () => {
  const result = await classifyInstagramCandidates(candidates);
  assert.equal(result.configured, false);
  assert.equal(result.model, DEFAULT_OPENCODE_MODEL);
  assert.equal(result.results.length, 0);
});

test("uses OpenCode CLI with Nemotron and parses JSONL text events", async () => {
  let args: string[] = [];
  let prompt = "";
  let command = "";
  const result = await classifyInstagramCandidates(candidates, {
    enabled: true,
    runner: async (receivedArgs, receivedPrompt, receivedCommand) => {
      args = receivedArgs; prompt = receivedPrompt; command = receivedCommand;
      return JSON.stringify({ type: "text", part: { type: "text", text: JSON.stringify(validResult) } }) + "\n";
    },
  });
  assert.equal(command, "opencode");
  assert.deepEqual(args, ["run", "--format", "json", "--agent", "plan", "--model", DEFAULT_OPENCODE_MODEL]);
  assert.match(prompt, /dan_doce/);
  assert.match(prompt, /potencial de relação comercial/);
  assert.match(prompt, /novos menus/);\n  assert.match(prompt, /potencial de relação comercial/);\n  assert.match(prompt, /novos menus/);
  assert.equal(result.configured, true);
  assert.equal(result.model, DEFAULT_OPENCODE_MODEL);
  assert.equal(result.results[0]?.label, "relevant");
  assert.equal(result.results[0]?.score, 88);
});

test("bounds candidate count and caption size before sending to OpenCode", async () => {
  let prompt = "";
  const many = Array.from({ length: 30 }, (_, index) => ({
    username: "baker", caption: "x".repeat(1500), postUrl: `https://www.instagram.com/p/POST${index}/`,
  }));
  await classifyInstagramCandidates(many, {
    enabled: true,
    runner: async (_args, value) => { prompt = value; return JSON.stringify({ results: [] }); },
  });
  assert.match(prompt, /POST24/);
  assert.doesNotMatch(prompt, /POST25/);
  assert.equal(prompt.includes("x".repeat(1001)), false);
});

test("ignores unknown URLs and invalid labels", async () => {
  const result = await classifyInstagramCandidates(candidates, {
    enabled: true,
    runner: async () => JSON.stringify({ results: [
      { postUrl: "https://example.com/fake", label: "relevant", score: 99, confidence: 99, suggestedAction: "review" },
      { postUrl: candidates[0]!.postUrl, label: "invented", score: 50, confidence: 50, suggestedAction: "review" },
    ] }),
  });
  assert.equal(result.results.length, 0);
});

test("rejects malformed model output", async () => {
  await assert.rejects(classifyInstagramCandidates(candidates, { enabled: true, runner: async () => "not JSON" }), /JSON válido/);
});

test("surfaces OpenCode execution errors", async () => {
  await assert.rejects(
    classifyInstagramCandidates(candidates, { enabled: true, runner: async () => { throw new Error("OpenCode unavailable"); } }),
    /OpenCode unavailable/,
  );
});
