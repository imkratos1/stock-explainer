import { market } from "@/lib/explain.ts";
import { reply } from "@/lib/route.ts";
export const maxDuration = 60;
export const dynamic = "force-dynamic";
export async function GET() {
  return reply(market, (m) => (m.ai && m.newsOk ? 900 : 60), "The market view did not load. Try again in a minute.");
}
