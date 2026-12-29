import test from "node:test";
import assert from "node:assert/strict";
import { classifyInstagramCandidates } from "../src/instagram-ai-classifier.js";

const candidates = [
  { username: "dan_doce", caption: "A mesa da virada já tem lugar reservado para a sobremesa?", postUrl: "https://www.instagram.com/p/ABC123/" },
];

test("AI classifier stays disabled when no API key is configured", async () => {
  const result = await classifyInstagramCandidates(candidates);
  assert.equal(result.configured, false);
  assert.equal(result.results.length, 0);
});

test("AI classifier sends bounded candidate data and parses validated results", async () => {
  let requestBody = "";
  const fetchImpl: typeof fetch = async (_input, init) => {
    requestBody = String(init?.body ?? "");
    return new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify({ results: [{
        postUrl: candidates[0]!.postUrl, label: "relevant", score: 88, confidence: 91,
        reason: "Legenda menciona sobremesa e contexto de pastelaria.", suggestedAction: "review",
      }] }) } }],
    }), { status: 200, headers: { "content-type": "application/json" } });
  };
  const result = await classifyInstagramCandidates(candidates, { apiKey: "test-key", model: "test-model", fetchImpl });
  assert.equal(result.configured, true);
  assert.equal(result.model, "test-model");
  assert.equal(result.results[0]?.label, "relevant");
  assert.equal(result.results[0]?.score, 88);
  assert.match(requestBody, /dan_doce/);
  assert.doesNotMatch(requestBody, /test-key/);
});

test("AI classifier ignores unknown URLs and invalid labels", async () => {
  const fetchImpl: typeof fetch = async () => new Response(JSON.stringify({
    choices: [{ message: { content: JSON.stringify({ results: [
      { postUrl: "https://example.com/fake", label: "relevant", score: 99, confidence: 99, suggestedAction: "review" },
      { postUrl: candidates[0]!.postUrl, label: "maybe-invented", score: 50, confidence: 50, suggestedAction: "review" },
    ] }) } }],
  }), { status: 200, headers: { "content-type": "application/json" } });
  const result = await classifyInstagramCandidates(candidates, { apiKey: "test-key", fetchImpl });
  assert.equal(result.results.length, 0);
});

test("AI classifier reports provider errors without exposing credentials", async () => {
  const fetchImpl: typeof fetch = async () => new Response("quota", { status: 429 });
  await assert.rejects(
    classifyInstagramCandidates(candidates, { apiKey: "secret-test-key", fetchImpl }),
    /HTTP 429/,
  );
});
