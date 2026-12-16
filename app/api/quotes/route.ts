import { brief, type Brief } from "@/lib/outlook.ts";
import { SYMBOL, badSymbol, reply } from "@/lib/route.ts";
export const maxDuration = 60;
export async function GET(req: Request) {
  const list = [...new Set((new URL(req.url).searchParams.get("symbols") ?? "").split(",").filter((s) => SYMBOL.test(s)))].slice(0, 30);
  if (!list.length) return badSymbol();
  return reply(async () => {
    const got = await Promise.allSettled(list.map(brief));
    if (got.every((g) => g.status === "rejected")) throw new Error("no prices");
    return { stocks: got.flatMap((g): Brief[] => (g.status === "fulfilled" ? [g.value] : [])), missing: list.filter((_, i) => got[i].status === "rejected") };
  }, () => 120, "Prices did not load. Try again in a minute.");
}
