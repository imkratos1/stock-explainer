import { details } from "@/lib/explain.ts";
import { SYMBOL, badSymbol, reply } from "@/lib/route.ts";
export const maxDuration = 45;
export async function GET(req: Request) {
  const symbol = new URL(req.url).searchParams.get("symbol") ?? "";
  if (!SYMBOL.test(symbol)) return badSymbol();
  return reply(() => details(symbol), () => 900, "The details did not load. Try again in a minute.");
}
