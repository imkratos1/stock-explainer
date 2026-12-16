import { join, keys, leave, okEndpoint } from "@/lib/alerts.ts";
import { reply } from "@/lib/route.ts";
export const maxDuration = 30;
export const dynamic = "force-dynamic";
const sorry = "Alerts could not be changed. Try again in a minute.";
export async function GET() { return reply(async () => ({ key: (await keys()).publicKey }), () => 0, sorry); }
export async function POST(req: Request) { const b = await req.json().catch(() => ({})); return reply(async () => ({ ok: await join(b) }), () => 0, sorry); }
export async function DELETE(req: Request) {
  const b = await req.json().catch(() => ({}));
  return reply(async () => { if (okEndpoint(b?.endpoint)) await leave(b.endpoint); return { ok: true }; }, () => 0, sorry);
}
