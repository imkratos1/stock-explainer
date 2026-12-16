import { latest } from "@/lib/latest.ts";
import { noStore } from "@/lib/http.ts";
import { SYMBOL, badSymbol } from "@/lib/route.ts";
import { INDUSTRIES } from "@/lib/industries.ts";
export const maxDuration = 30;
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams, symbol = p.get("symbol") ?? "", inds = (p.get("industries") ?? "").split(",").filter((i) => INDUSTRIES[i]).slice(0, 4);
  if (!SYMBOL.test(symbol)) return badSymbol();
  try { return Response.json(await latest(symbol, inds.length ? inds : undefined), { headers: { "Cache-Control": "public, max-age=0, s-maxage=60" } }); }
  catch (e) { console.error("[news]", e instanceof Error ? e.message : e); return Response.json({ error: "The news did not load. Try again in a minute." }, { status: 502, headers: noStore }); }
}
