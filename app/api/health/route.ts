import { aiCheck } from "@/lib/ai.ts";
import { todaysFilings } from "@/lib/filings.ts";
import { cached } from "@/lib/http.ts";
import { news } from "@/lib/news.ts";
import { series } from "@/lib/yahoo.ts";
export const maxDuration = 30;
export const dynamic = "force-dynamic";
/** Open /api/health to see which sources this server can reach. */
export async function GET() {
  const test = async (f: () => Promise<string>) => { const t = Date.now(); try { return { ok: true, says: await f(), ms: Date.now() - t }; } catch (e) { return { ok: false, says: e instanceof Error ? e.message : String(e), ms: Date.now() - t }; } };
  const [prices, headlines, filings, ai] = await Promise.all([
    test(async () => { const s = await series("^NSEI", "5d"); return `NIFTY 50 at ${s.price}, ${new Date(s.time * 1000).toISOString()}`; }),
    test(async () => `${(await news("Nifty", { days: 2 })).length} headlines`),
    test(async () => `${(await todaysFilings()).length} filings today`),
    aiCheck(),
  ]);
  return Response.json({ prices, headlines, filings, ai, region: process.env.VERCEL_REGION ?? null }, { headers: cached(300) });
}
