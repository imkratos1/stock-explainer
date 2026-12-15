import { resolve } from "@/lib/resolve.ts";
import { SYMBOL, reply } from "@/lib/route.ts";
export const maxDuration = 20;
export async function POST(req: Request) {
  const { q, context } = await req.json().catch(() => ({}));
  return reply(() => resolve(String(q ?? ""), SYMBOL.test(context ?? "") ? context : undefined), () => 0, "The search did not work. Try again.");
}
