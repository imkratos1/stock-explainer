import { SYMBOL, badSymbol, reply } from "@/lib/route.ts";
import { story } from "@/lib/story.ts";
export const maxDuration = 60;
export async function GET(req: Request) {
  const symbol = new URL(req.url).searchParams.get("symbol") ?? "";
  if (!SYMBOL.test(symbol)) return badSymbol();
  return reply(() => story(symbol), (s) => (s.ai ? 6 * 3600 : 600), "The past news did not load. Try again in a minute.");
}
