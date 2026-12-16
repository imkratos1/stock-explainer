import { outlook } from "@/lib/outlook.ts";
import { SYMBOL, badSymbol, reply } from "@/lib/route.ts";
export const maxDuration = 60;
export async function GET(req: Request) {
  const symbol = new URL(req.url).searchParams.get("symbol") ?? "";
  if (!SYMBOL.test(symbol)) return badSymbol();
  return reply(() => outlook(symbol), (o) => (o.ai ? 1800 : 120), "We could not put this together. Try again in a minute.");
}
