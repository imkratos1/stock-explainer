import { givesReason, isEvent } from "./check.ts";
import { alike, clean, feed, touching } from "./feed.ts";
import { filingsFor } from "./filings.ts";
import { industriesOf } from "./industries.ts";
import { about, news, newsQuery, type News } from "./news.ts";
import { profile } from "./resolve.ts";
import type { Source, Way } from "./drivers.ts";

const orNull = <T,>(p: Promise<T>) => p.catch(() => null);
/** Real events first seen in the headlines; "shares today" pages and tips are left out. */
const JUNK = /\b(share price|stock price|price live|shares? (today|live)|live updates?|market (size|share|report|outlook)|forecasts?|cagr|technical|52-week|moving average|volume|analysts? meet\w*|investor meet\w*|stocks to|q[1-4] results (today|date|preview)|among (major|top)|compare|delivery|intraday)\b|\?$/i;
export const worth = (n: News) => isEvent(n.title) || givesReason(n.title) || (!JUNK.test(n.title) && n.title.split(" ").length >= 6);
const search = (q: string) => q.replace(/ \(share OR.*$/, "");
export type Latest = { news: Source[]; wider: { id: string; kind: string; way: Way; why: string; strength: "strong" | "mild"; url: string; source: string; date: string }[]; newsOk: boolean; checkedAt: string };
export async function latest(symbol: string, industries?: string[]): Promise<Latest> {
  const info = await profile(symbol, symbol), isAbout = about(info), q = newsQuery(info);
  const [a, b, filed, f] = await Promise.all([
    orNull(news(search(q), { days: 21, limit: 25, keep: (n) => isAbout(n) && worth(n) })), orNull(news(q, { days: 21, limit: 25, keep: (n) => isAbout(n) && worth(n) })), filingsFor(symbol), orNull(feed()),
  ]);
  const filings: Source[] = filed.list.filter((x) => Date.now() - Date.parse(x.date) < 21 * 86400000 && x.text.length > 30).slice(0, 4).map((x) => ({ title: x.text, source: "Company filing, NSE", url: x.url, date: x.date }));
  const all = [...(a ?? []), ...(b ?? []), ...filings].sort((x, y) => y.date.localeCompare(x.date)).map(({ title, source, url, date }) => ({ title: clean(title), source, url, date }));
  return {
    news: all.filter((n, i) => all.findIndex((x) => alike(x.title, n.title, 0.55)) === i).slice(0, 10),
    wider: touching(f?.events ?? [], industries ?? industriesOf(symbol)).map(({ event: e, hit: h }) => ({ id: e.id, kind: e.kind, way: h.way, why: h.why, strength: h.strength, url: e.article, source: e.sources.find((s) => s.url === e.article)?.source ?? "", date: e.latest })),
    newsOk: !!(a || b), checkedAt: new Date().toISOString(),
  };
}
