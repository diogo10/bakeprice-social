import test from "node:test";
import assert from "node:assert/strict";
import { classifyInstagramCandidates } from "../src/instagram-ai-classifier.js";

const candidates = [
  { username: "dan_doce", caption: "A mesa da virada já tem lugar reservado para a sobremesa?", postUrl: "https://www.instagram.com/p/ABC123/" },
];

test("local classifier stays disabled when Ollama URL is not configured", async () => {
  const result = await classifyInstagramCandidates(candidates);
  assert.equal(result.configured, false);
  assert.equal(result.results.length, 0);
});

test("local classifier sends bounded data to Ollama and parses validated results", async () => {
  let requestUrl = "";
  let requestBody = "";
  const fetchImpl: typeof fetch = async (input, init) => {
    requestUrl = String(input);
    requestBody = String(init?.body ?? "");
    return new Response(JSON.stringify({
      message: { content: JSON.stringify({ results: [{
        postUrl: candidates[0]!.postUrl, label: "relevant", score: 88, confidence: 91,
        reason: "Legenda menciona sobremesa.", suggestedAction: "review",
      }] }) },
    }), { status: 200, headers: { "content-type": "application/json" } });
  };
  const result = await classifyInstagramCandidates(candidates, {
    baseUrl: "http://127.0.0.1:11434",
    model: "qwen2.5:3b",
    fetchImpl,
  });
  assert.equal(requestUrl, "http://127.0.0.1:11434/api/chat");
  assert.match(requestBody, /dan_doce/);
  assert.equal(result.configured, true);
  assert.equal(result.model, "qwen2.5:3b");
  assert.equal(result.results[0]?.label, "relevant");
  assert.equal(result.results[0]?.score, 88);
});

test("local classifier rejects remote Ollama endpoints", async () => {
  await assert.rejects(
    classifyInstagramCandidates(candidates, { baseUrl: "https://example.com" }),
    /local HTTP endpoint/,
  );
});

test("local classifier ignores unknown URLs and invalid labels", async () => {
  const fetchImpl: typeof fetch = async () => new Response(JSON.stringify({
    message: { content: JSON.stringify({ results: [
      { postUrl: "https://example.com/fake", label: "relevant", score: 99, confidence: 99, suggestedAction: "review" },
      { postUrl: candidates[0]!.postUrl, label: "maybe-invented", score: 50, confidence: 50, suggestedAction: "review" },
    ] }) },
  }), { status: 200, headers: { "content-type": "application/json" } });
  const result = await classifyInstagramCandidates(candidates, { baseUrl: "http://localhost:11434", fetchImpl });
  assert.equal(result.results.length, 0);
});

test("local classifier reports Ollama errors", async () => {
  const fetchImpl: typeof fetch = async () => new Response("model not found", { status: 404 });
  await assert.rejects(
    classifyInstagramCandidates(candidates, { baseUrl: "http://localhost:11434", fetchImpl }),
    /HTTP 404/,
  );
});
