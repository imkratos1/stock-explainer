/**
 * Writing help from free AI services, tried in turn. Any of them may be busy,
 * so a busy one is skipped for a minute, and if all fail we return null and the
 * caller shows the facts without it.
 */
type Try = { name: string; run: (prompt: string, signal: AbortSignal) => Promise<string> };

const gemini = (model: string): Try => ({
  name: model,
  run: async (prompt, signal) => {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST", signal, cache: "no-store",
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { temperature: 0.2, maxOutputTokens: 6000, responseMimeType: "application/json" } }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return ((await res.json())?.candidates?.[0]?.content?.parts ?? []).filter((p: any) => !p.thought).map((p: any) => p.text ?? "").join("");
  },
});
const groq = (model: string): Try => ({
  name: model,
  run: async (prompt, signal) => {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST", signal, cache: "no-store",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
      body: JSON.stringify({ model, messages: [{ role: "user", content: prompt }], temperature: 0.2, max_completion_tokens: 2500, reasoning_effort: "low", response_format: { type: "json_object" } }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json())?.choices?.[0]?.message?.content ?? "";
  },
});

/**
 * Vercel's own AI service. A deployed site signs in with a token Vercel gives it,
 * so there is no key to create or store. It runs on the account's free credit and
 * refuses requests when that is used up.
 */
async function vercelToken(): Promise<string | null> {
  try {
    const { headers } = await import("next/headers.js");
    return (await headers()).get("x-vercel-oidc-token") ?? process.env.VERCEL_OIDC_TOKEN ?? null;
  } catch { return process.env.VERCEL_OIDC_TOKEN ?? null; }
}
const gateway = (model: string, token: string): Try => ({
  name: `vercel ${model}`,
  run: async (prompt, signal) => {
    const res = await fetch("https://ai-gateway.vercel.sh/v1/chat/completions", {
      method: "POST", signal, cache: "no-store",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ model, messages: [{ role: "user", content: prompt }], temperature: 0.2, max_tokens: 4000 }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} ${(await res.text().catch(() => "")).slice(0, 220)}`);
    return (await res.json())?.choices?.[0]?.message?.content ?? "";
  },
});
const GATEWAY = ["openai/gpt-oss-120b", "deepseek/deepseek-v4.1-flash-1214", "google/gemini-3.5-flash-lite", "openai/gpt-oss-20b", "nvidia/nemotron-3.5-lightning-free"];

const list = (env: string | undefined, fallback: string[]) => env?.split(",").map((s) => s.trim()).filter(Boolean) ?? fallback;
async function tries(): Promise<Try[]> {
  const token = await vercelToken();
  return [
    ...(process.env.GEMINI_API_KEY ? list(process.env.GEMINI_MODELS, ["gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"]).map(gemini) : []),
    ...(process.env.GROQ_API_KEY ? list(process.env.GROQ_MODELS, ["openai/gpt-oss-120b", "openai/gpt-oss-20b"]).map(groq) : []),
    ...(token ? list(process.env.GATEWAY_MODELS, GATEWAY).map((m) => gateway(m, token)) : []),
  ];
}
/** Asks every model one tiny question and says what each answered. */
export async function aiCheck() {
  return Promise.all((await tries()).map(async (t) => {
    const at = Date.now();
    try { return { model: t.name, ok: /ok/i.test(await t.run('Reply with JSON only: {"ok":true}', AbortSignal.timeout(20000))), ms: Date.now() - at }; }
    catch (e) { return { model: t.name, ok: false, says: e instanceof Error ? e.message : String(e), ms: Date.now() - at }; }
  }));
}

const resting = new Map<string, number>();
export async function askJson<T>(prompt: string, valid: (x: any) => x is T): Promise<{ value: T; model: string } | null> {
  const deadline = Date.now() + 38000;
  for (const t of await tries()) {
    if ((resting.get(t.name) ?? 0) > Date.now()) continue;
    const left = deadline - Date.now();
    if (left < 3000) break;
    try {
      const raw = await t.run(prompt, AbortSignal.timeout(Math.min(left, 16000)));
      const value = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
      if (valid(value)) return { value, model: t.name };
      throw new Error("wrong shape");
    } catch (e) {
      console.warn(`[ai] ${t.name}: ${e instanceof Error ? e.message : e}`);
      // Busy or unreachable: leave it alone for a minute. A garbled reply may be fine next time.
      if (!(e instanceof SyntaxError) && !(e instanceof Error && e.message === "wrong shape")) resting.set(t.name, Date.now() + 60000);
    }
  }
  return null;
}
