import { answer } from "@/lib/explain.ts";
import { SYMBOL, reply } from "@/lib/route.ts";
import { SECTORS } from "@/lib/stocks.ts";
export const maxDuration = 60;
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const list = (x: unknown) => (Array.isArray(x) ? x.map(String) : []);
  return reply(() => answer(String(b.q ?? "").slice(0, 300), list(b.symbols).filter((s) => SYMBOL.test(s)).slice(0, 4), list(b.sectors).filter((s) => Object.hasOwn(SECTORS, s)).slice(0, 2), String(b.before ?? "").slice(0, 300)), () => 0, "That question did not go through. Try again in a minute.");
}
