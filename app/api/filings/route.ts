import { todaysEvents, todaysFilings } from "@/lib/filings.ts";
import { reply } from "@/lib/route.ts";
export const maxDuration = 30;
export const dynamic = "force-dynamic";
/** Read by the scheduled job that saves each day's filings. */
export async function GET() {
  return reply(async () => ({ filings: await todaysFilings(), events: await todaysEvents() }), () => 300, "The NSE filings feed is not answering.");
}
