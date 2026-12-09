import { BACKEND } from "./config.js";

export const VERSION = "0.3.0";
const ACTIONS = new Set(["login", "logout", "state", "rename", "style", "open_chest", "open_all", "practice", "hunt"]);
const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin"
};

function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), { status, headers: { ...JSON_HEADERS, ...extra } });
}
function cookieName(url) { return url.protocol === "https:" ? "__Host-wizurd_session" : "wizurd_session"; }
function sessionCookie(request, url) {
  const key = cookieName(url) + "=";
  const cookie = (request.headers.get("Cookie") || "").split(";").map(x => x.trim()).find(x => x.startsWith(key));
  return cookie ? cookie.slice(key.length) : null;
}
function setSession(url, token, age) {
  return `${cookieName(url)}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${url.protocol === "https:" ? "; Secure" : ""}`;
}

async function readPayload(request) {
  const limit = 4096;
  if (Number(request.headers.get("Content-Length")) > limit) return null;
  if (!request.body) return "";
  const reader = request.body.getReader(), chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) { await reader.cancel(); return null; }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder().decode(bytes);
}

export async function handleApi(request, backendFetch = fetch) {
  const url = new URL(request.url);
  const action = url.pathname.slice("/api/".length);
  if (action === "health") return json({ ok: true, version: VERSION });
  if (!ACTIONS.has(action)) return json({ ok: false, error: { code: "NOT_FOUND", message: "Not found." } }, 404);
  const expectedMethod = action === "state" ? "GET" : "POST";
  if (request.method !== expectedMethod) return json({ ok: false, error: { code: "METHOD", message: "Method not allowed." } }, 405);
  const origin = request.headers.get("Origin");
  if (origin && origin !== url.origin) return json({ ok: false, error: { code: "ORIGIN", message: "Request rejected." } }, 403);
  let payload = {};
  if (request.method === "POST") {
    if (!request.headers.get("Content-Type")?.startsWith("application/json")) return json({ ok: false, error: { code: "CONTENT_TYPE", message: "Use JSON." } }, 415);
    let raw;
    try { raw = await readPayload(request); }
    catch { return json({ ok: false, error: { code: "JSON", message: "Invalid request." } }, 400); }
    if (raw === null) return json({ ok: false, error: { code: "SIZE", message: "Request too large." } }, 413);
    try { payload = JSON.parse(raw); } catch { return json({ ok: false, error: { code: "JSON", message: "Invalid request." } }, 400); }
    if (!payload || Array.isArray(payload) || typeof payload !== "object") return json({ ok: false, error: { code: "JSON", message: "Invalid request." } }, 400);
  }
  try {
    const response = await backendFetch(`${BACKEND.url}/rest/v1/rpc/wizurd_gateway`, {
      method: "POST",
      headers: { apikey: BACKEND.publishableKey, "Content-Type": "application/json" },
      body: JSON.stringify({ p_action: action, p_payload: payload, p_token: sessionCookie(request, url) }),
      signal: AbortSignal.timeout(20000)
    });
    if (!response.ok) return json({ ok: false, error: { code: "UNAVAILABLE", message: "The camp is unreachable. Try again." } }, 503);
    const body = await response.json();
    if (!body || typeof body.ok !== "boolean") throw new Error("Invalid gateway response");
    const extra = {};
    if (body.session?.token) {
      const age = Math.max(0, Math.min(604800, Math.floor((Date.parse(body.session.expiresAt) - Date.now()) / 1000)));
      extra["Set-Cookie"] = setSession(url, body.session.token, age);
    }
    if (action === "logout" || body.error?.code === "UNAUTHORIZED") extra["Set-Cookie"] = setSession(url, "", 0);
    // Session tokens stay in HttpOnly cookies, never in the browser's JSON.
    delete body.session;
    const code = body.error?.code || "";
    const status = body.ok ? 200 : /UNAUTHORIZED|CREDENTIALS|AUTH|LOGIN_FAILED/.test(code) ? 401 : /RATE|LOCK/.test(code) ? 429 : 400;
    return json(body, status, extra);
  } catch {
    return json({ ok: false, error: { code: "UNAVAILABLE", message: "The camp is unreachable. Try again." } }, 503);
  }
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname.startsWith("/api/")) return handleApi(request);
    return env.ASSETS.fetch(request);
  }
};
