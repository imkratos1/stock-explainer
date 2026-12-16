import { feed } from "@/lib/feed.ts";
import { noStore } from "@/lib/http.ts";
export const maxDuration = 60;
export const dynamic = "force-dynamic";
/** The live feed. Shared for 30 seconds at most, and never served old while a new one is fetched. */
export async function GET() {
  try { return Response.json(await feed(), { headers: { "Cache-Control": "public, max-age=0, s-maxage=30" } }); }
  catch (e) { console.error("[feed]", e instanceof Error ? e.message : e); return Response.json({ error: "The news did not load. Try again in a minute." }, { status: 502, headers: noStore }); }
}
