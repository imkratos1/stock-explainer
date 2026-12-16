import { view } from "@/lib/radar.ts";
import { reply } from "@/lib/route.ts";
export const maxDuration = 60;
export const dynamic = "force-dynamic";
export async function GET() { return reply(view, (r) => (r.events.length ? 600 : 120), "Radar did not load. Try again in a minute."); }
