import { why } from "@/lib/explain.ts";
import { SYMBOL, badSymbol, reply } from "@/lib/route.ts";
export const maxDuration = 60;
export async function GET(req: Request) {
  const symbol = new URL(req.url).searchParams.get("symbol") ?? "";
  if (!SYMBOL.test(symbol)) return badSymbol();
  // A full answer is shared for 20 minutes; a partial one is retried soon.
  return reply(() => why(symbol), (w) => (w.ai && w.newsOk ? 1200 : 60), "We could not look up the reasons. Try again in a minute.");
}
