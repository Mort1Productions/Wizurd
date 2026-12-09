import test from "node:test";
import assert from "node:assert/strict";
import { handleApi, VERSION } from "../server/index.js";

const origin = "https://wizurd.example";
function post(action, payload = {}, headers = {}) {
  return new Request(`${origin}/api/${action}`, {
    method: "POST", headers: { "Content-Type": "application/json", Origin: origin, ...headers }, body: JSON.stringify(payload)
  });
}
const reply = body => async () => Response.json(body);

test("login returns a secure cookie and strips the session from JSON", async () => {
  const result = await handleApi(post("login", { login: "test", password: "test-only" }), reply({
    ok: true, data: { player: { name: "Moss" } }, session: { token: "a".repeat(64), expiresAt: new Date(Date.now() + 604800000).toISOString() }
  }));
  assert.equal(result.status, 200);
  assert.match(result.headers.get("Set-Cookie"), /^__Host-wizurd_session=a{64}; Path=\/; HttpOnly; SameSite=Strict; Max-Age=\d+; Secure$/);
  const json = await result.json();
  assert.equal(json.session, undefined);
  assert.equal(json.data.player.name, "Moss");
  assert.equal(result.headers.get("Cache-Control"), "no-store");
});

test("gateway receives only the server-selected session cookie", async () => {
  let forwarded;
  const result = await handleApi(post("rename", { name: "Wren", p_token: "spoof" }, { Cookie: "other=unrelated; __Host-wizurd_session=stored-token" }), async (url, options) => {
    assert.match(url, /\/rest\/v1\/rpc\/wizurd_gateway$/);
    forwarded = JSON.parse(options.body);
    assert.ok(options.headers.apikey.startsWith("sb_publishable_"));
    return Response.json({ ok: true });
  });
  assert.equal(result.status, 200);
  assert.equal(forwarded.p_action, "rename");
  assert.equal(forwarded.p_token, "stored-token");
});

test("invalid sessions and logout clear the browser cookie", async () => {
  const invalid = await handleApi(new Request(`${origin}/api/state`), reply({ ok: false, error: { code: "UNAUTHORIZED", message: "Please log in." } }));
  assert.equal(invalid.status, 401);
  assert.match(invalid.headers.get("Set-Cookie"), /Max-Age=0/);
  const logout = await handleApi(post("logout"), reply({ ok: true }));
  assert.match(logout.headers.get("Set-Cookie"), /Max-Age=0/);
});

test("cross-origin, wrong method, malformed JSON and unknown actions never reach the database", async () => {
  let calls = 0;
  const backend = async () => { calls++; return Response.json({ ok: true }); };
  const cases = [
    [post("login", {}, { Origin: "https://elsewhere.example" }), 403],
    [post("state"), 405],
    [post("unknown"), 404],
    [post("login", {}, { "Content-Type": "text/plain" }), 415],
    [new Request(`${origin}/api/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{" }), 400],
    [post("login", []), 400]
  ];
  for (const [request, status] of cases) assert.equal((await handleApi(request, backend)).status, status);
  assert.equal(calls, 0);
});

test("request limit counts UTF-8 bytes and cancels an oversized stream", async () => {
  const multibyte = post("rename", { name: "🌲".repeat(1100) });
  assert.equal((await handleApi(multibyte)).status, 413);
  let cancelled = false;
  const body = new ReadableStream({
    start(controller) { controller.enqueue(new Uint8Array(4100)); },
    cancel() { cancelled = true; }
  });
  const request = new Request(`${origin}/api/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body, duplex: "half" });
  assert.equal((await handleApi(request)).status, 413);
  assert.equal(cancelled, true);
});

test("unavailable or malformed upstream responses produce a recoverable error", async () => {
  for (const backend of [
    async () => { throw new Error("network"); },
    async () => new Response("upstream error", { status: 500 }),
    async () => new Response("invalid json"),
    reply({ unexpected: true })
  ]) {
    const response = await handleApi(post("practice"), backend);
    assert.equal(response.status, 503);
    assert.equal((await response.json()).error.code, "UNAVAILABLE");
  }
});

test("rate limits and failed credentials retain their correct HTTP status", async () => {
  for (const [code, status] of [["RATE_LIMIT", 429], ["LOGIN_FAILED", 401], ["INVALID_NAME", 400]]) {
    const response = await handleApi(post("login"), reply({ ok: false, error: { code, message: "Try again" } }));
    assert.equal(response.status, status);
  }
});

test("health reports the deployed version without using the database", async () => {
  const response = await handleApi(new Request(`${origin}/api/health`));
  assert.deepEqual(await response.json(), { ok: true, version: VERSION });
});
