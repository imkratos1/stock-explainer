import { get } from "./http.ts";
import { direction, givesReason } from "./check.ts";
import { istDay, norm } from "./text.ts";
import type { Stock } from "./types.ts";

export type News = { title: string; source: string; url: string; date: string };

const decode = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").trim();
const tag = (x: string, n: string) => decode(x.match(new RegExp(`<${n}[^>]*>([\\s\\S]*?)</${n}>`, "i"))?.[1] ?? "");

// Tips and price targets are opinions about the future, not reasons for a past move.
const TIPS = /target price|price target|\btarget\b.*(₹|rs\.?)|stocks? to (buy|watch|sell)|\bbuy or sell\b|should you (buy|sell|invest)|multibagger|\bbuy,? (sell|hold)\b|top picks?|stock picks?|\bastro|\bupside\b|stock target|\btgt\b|\bSL \d|fair value|analysts? (lift|cut|raise)|trade setup|hot stocks|technical (view|analysis)/i;
// Sites that publish machine-written or promotional market posts.
const WEAK = /multibagg|univest|scanx|unlistedzone|simply ?wall|stocktwits|tradingview ideas/i;
// "Tecsys (TSX:TCS)": the same letters, a different company.
const FOREIGN = /\((?!NSE|BSE)[A-Z]{2,7}\s?:\s?[A-Z.]{1,6}\)/;
export const usable = (n: News) => !TIPS.test(n.title) && !WEAK.test(n.source) && !FOREIGN.test(n.title) && n.title.length <= 190 && !/[#\n]/.test(n.title);

async function google(q: string, limit: number, ms = 8000): Promise<News[]> {
  // A search about the past gives the same answer all day; a search about now must not.
  const xml = await (await get(`https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-IN&gl=IN&ceid=IN:en`, { ms, revalidate: /\bbefore:/.test(q) ? 43200 : 60 })).text();
  return xml.split(/<item>/i).slice(1).map((x) => {
    const source = tag(x, "source");
    const title = tag(x, "title");
    const d = new Date(tag(x, "pubDate"));
    return { title: source && title.endsWith(` - ${source}`) ? title.slice(0, -source.length - 3) : title, source: source || "News", url: tag(x, "link"), date: isNaN(+d) ? "" : d.toISOString() };
  }).filter((n) => n.title && /^https?:/.test(n.url) && n.date).slice(0, limit * 3);
}

async function gdelt(q: string, days: number): Promise<News[]> {
  const plain = q.replace(/\b(when|after|before):\S+/g, "").replace(/\s+/g, " ").trim();
  const j = await (await get(`https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(`(${plain}) sourcecountry:IN sourcelang:english`)}&mode=artlist&format=json&maxrecords=30&sort=datedesc&timespan=${days}d`, { revalidate: 900 })).json();
  return (j?.articles ?? []).map((a: any) => ({
    title: String(a.title ?? "").replace(/\s+([,.:;?!%])/g, "$1"), source: a.domain, url: a.url,
    date: String(a.seendate ?? "").replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/, "$1-$2-$3T$4:$5:$6Z"),
  })).filter((n: News) => n.title && /^https?:/.test(n.url) && !isNaN(Date.parse(n.date)));
}

/** News search with a second source behind it. An empty list means nothing was found; a throw means both failed. */
export async function news(q: string, { days = 7, limit = 10, keep = () => true, quick = false }: { days?: number; limit?: number; keep?: (n: News) => boolean; /** One source and a short wait, for when many searches run together. */ quick?: boolean } = {}): Promise<News[]> {
  let found: News[];
  try { found = await google(`${q} when:${days}d`, limit, quick ? 3500 : undefined); }
  catch (e) { if (quick) throw e; found = await gdelt(q, Math.min(days, 80)); }
  const since = Date.now() - days * 86400000 - 86400000;
  return tidy(found.filter((n) => Date.parse(n.date) >= since && keep(n)), limit);
}

/** Headlines about one day's move: from that day or the next, and not pointing the other way. */
export async function newsOn(q: string, date: string, pct: number, keep: (n: News) => boolean, limit = 2): Promise<News[]> {
  const d = Date.parse(date);
  const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
  const found = await google(`${q} after:${iso(d - 86400000)} before:${iso(d + 2 * 86400000)}`, 10);
  return tidy(found.filter((n) => keep(n) && fitsDay(n, date, pct)), limit);
}
/** Headlines from a stretch of time, for a slow rise or fall. */
export async function newsBetween(q: string, from: string, to: string, keep: (n: News) => boolean, limit = 14): Promise<News[]> {
  return tidy((await google(`${q} after:${from} before:${to}`, 14)).filter(keep), limit);
}
export function fitsDay(n: News, date: string, pct: number): boolean {
  const on = istDay(n.date);
  if (on !== date && on !== iso1(date)) return false;
  const way = direction(n.title);
  // A next-day headline has to agree with the move, or it is probably about the next day's price.
  return on === date ? way === 0 || way === Math.sign(pct) : way === Math.sign(pct);
}
const iso1 = (date: string) => new Date(Date.parse(date) + 86400000).toISOString().slice(0, 10);

/** Several searches at once. Headlines that name a cause come first, then the newest. */
export async function newsFrom(queries: string[], opts: { days: number; limit: number; keep?: (n: News) => boolean }): Promise<News[]> {
  const got = await Promise.allSettled(queries.map((q) => news(q, { ...opts, limit: 20 })));
  if (got.every((g) => g.status === "rejected")) throw new Error("news search failed");
  const all = tidy(got.flatMap((g) => (g.status === "fulfilled" ? g.value : [])), 60);
  return [...all.filter((n) => givesReason(n.title)), ...all.filter((n) => !givesReason(n.title))].slice(0, opts.limit);
}

function tidy(list: News[], limit: number): News[] {
  const seen = new Set<string>();
  return list.filter((n) => {
    const k = norm(n.title).slice(0, 60);
    if (!usable(n) || seen.has(k)) return false;
    seen.add(k);
    return true;
  }).sort((a, b) => b.date.localeCompare(a.date)).slice(0, limit);
}

// Family and group names that several listed companies share. Fine for finding a stock, too loose for judging whose news it is.
const SHARED = new Set("kirloskar oberoi kalyan inox aarti avanti chambal dalmia paradeep triveni welspun mazagon gokaldas balrampur titagarh waaree tata adani birla bajaj jsw godrej mahindra murugappa".split(" "));
// "HDFC Life" is not HDFC Bank, and "Reliance Power" is not Reliance Industries.
const OTHER = /^(life|amc|ergo|securities|mutual|mf|asset|pru\w*|lombard|power|infra\w*|capital|home|communications?|general|brothers|pneumatic|ferrous|electric|finance|financial|logistics|holidays|lifespace\w*|insurance|cards?|chemicals?|elxsi|technologies|consumer|steel|motors|green|ports|total|energy|wilmar|enterprises|industries|investments?|housing|retail|jio|naval|foundation|trust|hospitals?|neo|research|tyres|cement|jewellers|realty|river)$/;
// KOEL is Kirloskar Oil Engines; Koel is a river and a film star. Only the capitals count.
const CAPS = new Set(["koel"]);
/** How headlines refer to this company. */
export function handles(stock: Pick<Stock, "symbol" | "name" | "aliases">): string[] {
  const ticker = stock.symbol.replace(/\.(NS|BO)$/, "");
  const words = stock.name.replace(/\b(Limited|Ltd\.?|\(India\))/gi, "").trim();
  return [...new Set([words, ticker, ...stock.aliases].map(norm).filter((h) => h.length > 1 && !SHARED.has(h)))];
}
export function about(stock: Pick<Stock, "symbol" | "name" | "aliases">) {
  const hs = handles(stock);
  return (n: News) => { const t = ` ${norm(n.title).replace(/\bself reliance\b/g, "")} `; return hs.some((h) => {
    if (CAPS.has(h) && !new RegExp(`\\b${h.toUpperCase()}\\b`).test(n.title)) return false;
    for (let at = t.indexOf(` ${h} `); at >= 0; at = t.indexOf(` ${h} `, at + 1)) {
      const next = t.slice(at + h.length + 2).split(" ")[0];
      if (next !== "peer" && (!OTHER.test(next) || hs.some((x) => x.startsWith(`${h} ${next}`)))) return true;
    }
    return false;
  }); };
}
export function newsQuery(stock: Pick<Stock, "symbol" | "name" | "aliases">): string {
  const name = stock.name.replace(/\b(Limited|Ltd\.?)/gi, "").trim();
  const ticker = stock.symbol.replace(/\.(NS|BO)$/, "");
  // Short names such as SBI and L&T are what headlines actually use.
  const names = [name, ...(ticker !== name.toUpperCase() ? [ticker] : []), ...stock.aliases.filter((x) => x.length > 2 && !SHARED.has(x) && !CAPS.has(x)).slice(0, 2)];
  return `(${[...new Set(names)].map((x) => `"${x}"`).join(" OR ")}) (share OR shares OR stock OR results)`;
}
