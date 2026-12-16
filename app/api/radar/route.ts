import { after } from "next/server";
import { deliver } from "@/lib/alerts.ts";
import { scan, view } from "@/lib/radar.ts";
import { reply } from "@/lib/route.ts";
export const maxDuration = 60;
export const dynamic = "force-dynamic";
const OLD = 25 * 60000;
/** Opening the app also refreshes an old scan, in case the schedule is late. */
export async function GET() {
  const work = async () => {
    const r = await view();
    if (Date.now() - Date.parse(r.scannedAt) > OLD) after(async () => { await deliver(await scan()); });
    return r;
  };
  return reply(work, (r) => (r.events.length ? 300 : 120), "Radar did not load. Try again in a minute.");
}
