import test from "node:test";
import assert from "node:assert/strict";
import {
  buildSafariSessionDiagnosticScript,
  parseSafariSessionDiagnostic,
} from "../src/safari-session.js";

test("Safari diagnostic script opens Instagram in the existing Safari window and reads page metadata only", () => {
  const script = buildSafariSessionDiagnosticScript();
  assert.match(script, /tell application "Safari"/);
  assert.match(script, /make new tab with properties/);
  assert.match(script, /do JavaScript/);
  assert.match(script, /document\.title/);
  assert.match(script, /document\.readyState/);
  assert.doesNotMatch(script, /document\.cookie|localStorage|sessionStorage/);
});

test("Safari diagnostic parser identifies a likely logged-in page without claiming account identity", () => {
  const result = parseSafariSessionDiagnostic(JSON.stringify({
    url: "https://www.instagram.com/",
    title: "Instagram",
    readyState: "complete",
    loginFormVisible: false,
  }));
  assert.equal(result.sessionLikelyAuthenticated, true);
  assert.equal(result.loginFormVisible, false);
});

test("Safari diagnostic parser detects the login screen", () => {
  const result = parseSafariSessionDiagnostic(JSON.stringify({
    url: "https://www.instagram.com/accounts/login/",
    title: "Login",
    readyState: "complete",
    loginFormVisible: true,
  }));
  assert.equal(result.sessionLikelyAuthenticated, false);
  assert.equal(result.loginFormVisible, true);
});

test("Safari diagnostic parser rejects non-Instagram pages", () => {
  assert.throws(() => parseSafariSessionDiagnostic(JSON.stringify({
    url: "https://example.com/",
    title: "Example",
    readyState: "complete",
    loginFormVisible: false,
  })), /URL válido do Instagram/);
});
