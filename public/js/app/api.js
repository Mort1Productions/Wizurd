export class GameError extends Error {
  constructor(message, code, status) { super(message); this.code = code; this.status = status; }
}
export async function request(action, payload = {}) {
  const response = await fetch(`/api/${action}`, {
    method: action === "state" ? "GET" : "POST", credentials: "same-origin",
    headers: action === "state" ? {} : { "Content-Type": "application/json" },
    body: action === "state" ? undefined : JSON.stringify(payload),
    signal: AbortSignal.timeout(25000)
  }).catch(() => { throw new GameError("Connection lost. Try again.", "NETWORK", 0); });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.ok) throw new GameError(result?.error?.message || "Something went wrong.", result?.error?.code || "SERVER", response.status);
  return result;
}
