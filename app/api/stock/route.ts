import { facts } from "@/lib/explain.ts";
import { SYMBOL, badSymbol, reply } from "@/lib/route.ts";
export const maxDuration = 30;
export async function GET(req: Request) {
  const symbol = new URL(req.url).searchParams.get("symbol") ?? "";
  if (!SYMBOL.test(symbol)) return badSymbol();
  return reply(() => facts(symbol), (f) => (f.open ? 60 : 300), "The price service is not answering. Try again in a minute.");
}
