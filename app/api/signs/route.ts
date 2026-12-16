import { signs } from "@/lib/outlook.ts";
import { SYMBOL, badSymbol, reply } from "@/lib/route.ts";
export const maxDuration = 30;
/** The figures behind "Check before you buy". Your amounts never leave the phone. */
export async function GET(req: Request) {
  const symbol = new URL(req.url).searchParams.get("symbol") ?? "";
  if (!SYMBOL.test(symbol)) return badSymbol();
  return reply(() => signs(symbol), () => 600, "We could not check this one. Try again in a minute.");
}
