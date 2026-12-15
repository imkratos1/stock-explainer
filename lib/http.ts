const UA = "Mozilla/5.0 (compatible; StockExplainer/0.1; personal use)";

export async function get(url: string, { ms = 8000, revalidate = 60 }: { ms?: number; revalidate?: number } = {}): Promise<Response> {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "*/*" },
    signal: AbortSignal.timeout(ms),
    next: { revalidate },
  } as RequestInit);
  if (!res.ok) throw new Error(`${new URL(url).hostname} answered ${res.status}`);
  return res;
}

/** Shared cache at the edge: one visitor's lookup serves everyone for a while. */
export const cached = (seconds: number) => ({ "Cache-Control": `public, s-maxage=${seconds}, stale-while-revalidate=${seconds}` });
export const noStore = { "Cache-Control": "no-store" };
