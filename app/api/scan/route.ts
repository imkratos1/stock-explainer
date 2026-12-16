import { deliver } from "@/lib/alerts.ts";
import { scan } from "@/lib/radar.ts";
import { reply } from "@/lib/route.ts";
export const maxDuration = 60;
export const dynamic = "force-dynamic";
/** Called on a schedule. Anyone may open it: it does nothing more than once every 15 minutes. */
export async function GET() {
  return reply(async () => { const started = Date.now(), r = await scan(); const fresh = Date.parse(r.scannedAt) >= started - 1000; const d = fresh ? await deliver(r) : null; return { scannedAt: r.scannedAt, ran: fresh, ai: r.ai, events: r.events.length, alerts: d }; }, () => 0, "The scan did not finish.");
}
