const UA = "Mozilla/5.0 (compatible; StockExplainer/0.1; personal use)";

// Short-lived copies, so one page that needs the same price five times asks once.
// Next's own cache answers with the OLD copy first, which would show yesterday's news on the first refresh of the day.
const recent = new Map<string, { at: number; body: Promise<{ status: number; text: string }> }>();
const HOLD = 25_000;

async function fetchText(url: string, ms: number): Promise<{ status: number; text: string }> {
  const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "*/*" }, signal: AbortSignal.timeout(ms), cache: "no-store" });
  return { status: res.status, text: await res.text() };
}
export async function get(url: string, { ms = 8000, revalidate = 60 }: { ms?: number; revalidate?: number } = {}): Promise<Response> {
  const fail = (status: number) => new Error(`${new URL(url).hostname} answered ${status}`);
  if (revalidate > 900) {
    const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "*/*" }, signal: AbortSignal.timeout(ms), next: { revalidate } } as RequestInit);
    if (!res.ok) throw fail(res.status);
    return res;
  }
  const now = Date.now();
  if (recent.size > 600) for (const [k, v] of recent) if (now - v.at > HOLD) recent.delete(k);
  let hit = recent.get(url);
  if (!hit || now - hit.at > HOLD) {
    hit = { at: now, body: fetchText(url, ms) };
    recent.set(url, hit);
    hit.body.then((r) => { if (r.status !== 200) recent.delete(url); }, () => recent.delete(url));
  }
  const { status, text } = await hit.body;
  if (status < 200 || status > 299) throw fail(status);
  return new Response(text);
}

/** Shared cache at the edge: one visitor's lookup serves everyone for a while. */
export const cached = (seconds: number) => ({ "Cache-Control": `public, s-maxage=${seconds}, stale-while-revalidate=${Math.min(seconds, 120)}` });
export const noStore = { "Cache-Control": "no-store" };
