import { get } from "./http.ts";
import { STOCKS, findStock } from "./stocks.ts";
import { coreName, norm } from "./text.ts";
import type { Filing, Upcoming } from "./types.ts";

/**
 * Company filings, from the RSS feeds NSE publishes for subscribers.
 * Each feed holds one day, so a scheduled job in this repo saves them to the
 * `data` branch; we read today's feed and the saved days together.
 */
const FEED = "https://nsearchives.nseindia.com/content/RSS/";
export const FILINGS_PAGE = "https://www.nseindia.com/companies-listing/corporate-filings-announcements";

const ROUTINE = /trading window|newspaper|loss of (share )?certificate|duplicate (share )?certificate|certificate under sebi|reg(ulation)?\.? ?74|net asset value|\bnav\b|analysts?\/institutional|investor meet|con\.? ?call|recording|transcript|shareholders? meeting|voting results|book closure|esop|esos|allotment of (equity )?shares under/i;
const MONTHS = "JanFebMarAprMayJunJulAugSepOctNovDec";
/** "15-Dec-2026 09:26:30" is Indian time. */
export function nseDate(s: string): string | null {
  const m = s.trim().match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})(?: (\d\d):(\d\d)(?::(\d\d))?)?/);
  if (!m) return null;
  const month = MONTHS.indexOf(m[2][0].toUpperCase() + m[2].slice(1).toLowerCase()) / 3 + 1;
  if (month < 1 || month % 1) return null;
  return new Date(`${m[3]}-${String(month).padStart(2, "0")}-${m[1].padStart(2, "0")}T${m[4] ?? "00"}:${m[5] ?? "00"}:${m[6] ?? "00"}+05:30`).toISOString();
}
const items = (xml: string) => xml.split(/<item>/i).slice(1).map((x) => {
  const tag = (n: string) => (x.match(new RegExp(`<${n}[^>]*>([\\s\\S]*?)</${n}>`, "i"))?.[1] ?? "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&amp;/g, "&").replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').trim();
  return { title: tag("title"), link: tag("link"), text: tag("description"), pub: tag("pubDate") };
});

const BY_NAME = new Map(STOCKS.map((s) => [coreName(s.name), s.symbol.slice(0, -3)]));
/** The code in the file name is typed by whoever uploads it ("ULTRACEMCO1", "lakshmits"), so the company's name decides where it can. */
export function codeFor(typed: string, name: string): string {
  const known = BY_NAME.get(coreName(name));
  if (known) return known;
  const code = typed.toUpperCase();
  if (findStock(`${code}.NS`)) return code;
  const bare = code.replace(/\d+$/, "");
  return findStock(`${bare}.NS`) || /\D\d{1,4}$/.test(code) && bare.length >= 3 ? bare : code;
}
export function parseFilings(xml: string): Filing[] {
  return items(xml).flatMap(({ title, link, text, pub }) => {
    const date = nseDate(pub);
    const symbol = decodeURIComponent(link.match(/\/corporate\/([A-Za-z0-9&%-]+?)_\d{8,}/)?.[1] ?? "");
    const [body, subject = ""] = text.split(/\|\s*SUBJECT:\s*/i);
    if (!date || !symbol || !link.startsWith("https://nsearchives.nseindia.") || ROUTINE.test(`${subject} ${body}`)) return [];
    return [{ symbol: codeFor(symbol, title), name: title, subject: subject.trim(), url: link, date, text: cleanText(body, title).slice(0, 260) }];
  });
}
function cleanText(body: string, name: string) {
  let t = body.replace(/\s+/g, " ").trim();
  if (t.toLowerCase().startsWith(name.toLowerCase())) t = t.slice(name.length).trim();
  t = t.replace(/^has (informed|submitted to) the exchange\s*(regarding|about|that)?\s*/i, "").replace(/^['"]|['".]+$/g, "").trim();
  return t ? t[0].toUpperCase() + t.slice(1) : body;
}

const calm = (s: string) => (s === s.toUpperCase() ? s.toLowerCase().replace(/\brs\b/g, "Rs").replace(/\/-/g, "") : s);
export type Event = Upcoming & { name: string };
/** Board meetings and ex-dates ahead. */
export function parseEvents(xml: string, kind: "board" | "action"): Event[] {
  return items(xml).flatMap(({ title, text }) => {
    const raw = (kind === "action" ? title.match(/Ex-Date:\s*(\S+)/i)?.[1] : `${title} ${text}`.match(/\d{1,2}-[A-Za-z]{3}-\d{4}/)?.[0]) ?? "";
    const date = nseDate(raw);
    if (!date) return [];
    const purpose = text.match(/PURPOSE:?\s*([^|]+)/i)?.[1]?.trim();
    const name = title.replace(/\s+-\s+.*$/, "").trim();
    return [kind === "action"
      ? { name, date, what: `Ex-date: ${calm(purpose || "corporate action")}`, url: "https://www.nseindia.com/companies-listing/corporate-filings-actions", source: "NSE corporate actions" }
      : { name, date, what: `Board meeting${purpose ? `: ${purpose}` : ""}`, url: "https://www.nseindia.com/companies-listing/corporate-filings-board-meetings", source: "NSE board meetings" }];
  });
}

const feed = async (file: string) => (await get(FEED + file, { revalidate: 300 })).text();
export const todaysFilings = async () => parseFilings(await feed("Online_announcements.xml"));
export async function todaysEvents(): Promise<Event[]> {
  const [b, a] = await Promise.allSettled([feed("Board_Meetings.xml"), feed("Corporate_action.xml")]);
  return [...(b.status === "fulfilled" ? parseEvents(b.value, "board") : []), ...(a.status === "fulfilled" ? parseEvents(a.value, "action") : [])];
}

function savedUrl(path: string): string | null {
  const { VERCEL_GIT_REPO_OWNER: owner, VERCEL_GIT_REPO_SLUG: repo, FILINGS_BASE } = process.env;
  const base = FILINGS_BASE ?? (owner && repo ? `https://raw.githubusercontent.com/${owner}/${repo}/data` : null);
  return base && `${base}/${path}`;
}
async function saved<T>(path: string): Promise<T[]> {
  const url = savedUrl(path);
  if (!url) return [];
  try { return await (await get(url, { revalidate: 900 })).json(); } catch { return []; }
}

export async function savedEvents(): Promise<Event[]> {
  const [live, old] = await Promise.allSettled([todaysEvents(), saved<Event>("events.json")]);
  return [...(live.status === "fulfilled" ? live.value : []), ...(old.status === "fulfilled" ? old.value : [])];
}

export async function filingsFor(symbol: string): Promise<{ list: Filing[]; ok: boolean }> {
  if (!symbol.endsWith(".NS")) return { list: [], ok: false };
  const ticker = symbol.slice(0, -3);
  const [today, old] = await Promise.allSettled([todaysFilings(), saved<Filing>(`filings/${encodeURIComponent(ticker)}.json`)]);
  const all = [...(today.status === "fulfilled" ? today.value.filter((f) => f.symbol === ticker) : []), ...(old.status === "fulfilled" ? old.value : [])];
  const seen = new Set<string>();
  return { ok: today.status === "fulfilled", list: all.filter((f) => !seen.has(f.url) && seen.add(f.url)).sort((a, b) => b.date.localeCompare(a.date)) };
}

const FIXED: Upcoming[] = [
  { date: "2027-01-27T00:00:00Z", what: "US Federal Reserve rate decision (meeting 26–27 Jan)", source: "Federal Reserve", url: "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm" },
  { date: "2027-02-05T00:00:00Z", what: "RBI interest rate decision (meeting 3–5 Feb)", source: "Reserve Bank of India", url: "https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx?prid=62422" },
  { date: "2027-03-17T00:00:00Z", what: "US Federal Reserve rate decision (meeting 16–17 Mar)", source: "Federal Reserve", url: "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm" },
];
/** SEBI's deadline for the next quarterly results: 45 days after the quarter, 60 after March. */
export function resultsDeadline(now = new Date()): Upcoming {
  const y = now.getUTCFullYear();
  const ends: [string, string, string][] = [[`${y}-02-14`, "December", `${y - 1}-12-31`], [`${y}-05-30`, "March", `${y}-03-31`], [`${y}-08-14`, "June", `${y}-06-30`], [`${y}-11-14`, "September", `${y}-09-30`], [`${y + 1}-02-14`, "December", `${y}-12-31`]];
  const [date, q] = ends.find(([d]) => Date.parse(d) >= now.getTime())!;
  return { date: `${date}T00:00:00Z`, what: `Last day to publish ${q} quarter results (the company's own date may be earlier)`, source: "SEBI rule, NSE compliance calendar", url: "https://www.nseindia.com/companies-listing/compliance-information-compliance-calendar-main-board" };
}

export async function upcoming(name: string, filings: Filing[]): Promise<Upcoming[]> {
  const now = Date.now() - 86400000;
  const key = coreName(name);
  const own = (await savedEvents()).filter((e) => coreName(e.name) === key);
  for (const f of filings) {
    const d = f.text.match(/meeting (?:is |to be |will be )?(?:held|scheduled)(?: to be held)? on (\d{1,2}-[A-Za-z]{3}-\d{4})/i)?.[1];
    const date = d && nseDate(d);
    if (date) own.push({ name, date, what: f.text.slice(0, 140), source: "NSE filing", url: f.url });
  }
  const seen = new Set<string>();
  const mine = own.filter((e) => Date.parse(e.date) >= now).filter((e) => { const k = e.date + e.what.slice(0, 13); return !seen.has(k) && seen.add(k); }).map(({ name: _, ...e }) => e);
  return [...mine, resultsDeadline(), ...policyDates()].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6);
}
export const policyDates = () => FIXED.filter((e) => Date.parse(e.date) >= Date.now() - 86400000).slice(0, 2);
