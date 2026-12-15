import { get } from "./http.ts";
import { norm } from "./text.ts";
import type { Stock } from "./types.ts";

export type News = { title: string; source: string; url: string; date: string };

const decode = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").trim();
const tag = (x: string, n: string) => decode(x.match(new RegExp(`<${n}[^>]*>([\\s\\S]*?)</${n}>`, "i"))?.[1] ?? "");

// Tips and price targets are opinions about the future, not reasons for a past move.
const TIPS = /target price|price target|\btarget\b.*(₹|rs\.?)|stocks? to (buy|watch|sell)|\bbuy or sell\b|should you (buy|sell|invest)|multibagger|\bbuy,? (sell|hold)\b|top picks?|stock picks?|\bastro/i;

async function google(q: string, limit: number): Promise<News[]> {
  const xml = await (await get(`https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-IN&gl=IN&ceid=IN:en`, { revalidate: 600 })).text();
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
export async function news(q: string, { days = 7, limit = 10, keep = () => true }: { days?: number; limit?: number; keep?: (n: News) => boolean } = {}): Promise<News[]> {
  let found: News[];
  try { found = await google(`${q} when:${days}d`, limit); }
  catch { found = await gdelt(q, Math.min(days, 80)); }
  const since = Date.now() - days * 86400000 - 86400000;
  return tidy(found.filter((n) => Date.parse(n.date) >= since && keep(n)), limit);
}

export async function newsOn(q: string, date: string, keep: (n: News) => boolean, limit = 2): Promise<News[]> {
  const d = Date.parse(date);
  const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
  return tidy((await google(`${q} after:${iso(d - 86400000)} before:${iso(d + 2 * 86400000)}`, 8)).filter(keep), limit);
}

function tidy(list: News[], limit: number): News[] {
  const seen = new Set<string>();
  return list.filter((n) => {
    const k = norm(n.title).slice(0, 60);
    if (TIPS.test(n.title) || seen.has(k)) return false;
    seen.add(k);
    return true;
  }).sort((a, b) => b.date.localeCompare(a.date)).slice(0, limit);
}

/** How headlines refer to this company. */
export function handles(stock: Pick<Stock, "symbol" | "name" | "aliases">): string[] {
  const ticker = stock.symbol.replace(/\.(NS|BO)$/, "");
  const words = stock.name.replace(/\b(Limited|Ltd\.?|\(India\))/gi, "").trim();
  return [...new Set([words, ticker, ...stock.aliases].map(norm).filter((h) => h.length > 1))];
}
export function about(stock: Pick<Stock, "symbol" | "name" | "aliases">) {
  const hs = handles(stock);
  return (n: News) => { const t = ` ${norm(n.title)} `; return hs.some((h) => t.includes(` ${h} `)); };
}
export function newsQuery(stock: Pick<Stock, "symbol" | "name" | "aliases">): string {
  const name = stock.name.replace(/\b(Limited|Ltd\.?)/gi, "").trim();
  const ticker = stock.symbol.replace(/\.(NS|BO)$/, "");
  const extra = stock.aliases.find((a) => a.length > 3);
  return `("${name}"${ticker !== name.toUpperCase() ? ` OR "${ticker}"` : ""}${extra ? ` OR "${extra}"` : ""}) (share OR shares OR stock OR results)`;
}
