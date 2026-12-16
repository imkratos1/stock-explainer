import { feed } from "@/lib/feed.ts";
import { noStore } from "@/lib/http.ts";
export const maxDuration = 60;
export const dynamic = "force-dynamic";
/**
 * The live feed. Shared for 30 seconds at most, and never served old while a new one is fetched.
 * With ?last, the copy the edge already has comes back at once, so a first visit has something to read while the live one loads.
 */
export async function GET(req: Request) {
  const last = new URL(req.url).searchParams.has("last");
  try { return Response.json(await feed(), { headers: { "Cache-Control": last ? "public, max-age=0, s-maxage=60, stale-while-revalidate=86400" : "public, max-age=0, s-maxage=30" } }); }
  catch (e) { console.error("[feed]", e instanceof Error ? e.message : e); return Response.json({ error: "The news did not load. Try again in a minute." }, { status: 502, headers: noStore }); }
}
