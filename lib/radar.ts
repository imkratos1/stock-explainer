import { DRIVERS, type Way } from "./drivers.ts";
import { todaysFilings } from "./filings.ts";
import { feed, told, touching, type Event } from "./feed.ts";
import { industriesOf, tracked } from "./industries.ts";
import { findStock } from "./stocks.ts";
import { load, save } from "./store.ts";
import type { Filing } from "./types.ts";
import { sparks, type Spark } from "./yahoo.ts";

/**
 * A saved reading of the feed, made on a schedule. The page never waits for it: it exists so phone alerts
 * know what is new, and so every "likely to rise / fall" can be checked against what prices did next.
 */
const DAY = 86400000;
/** A new name starts the record afresh when the way calls are made has changed. */
export const STATE = "radar-3.json";
export type Call = { id: string; event: string; who: string; way: Way; at: string; due: string; result?: "right" | "wrong" | "flat"; gap?: number };
export type Filed = { symbol: string; name: string; way: Way | null; text: string; url: string; date: string };
export type Radar = { scannedAt: string; events: Event[]; company: Filed[]; calls: Call[]; sent: string[] };
const EMPTY: Radar = { scannedAt: "", events: [], company: [], calls: [], sent: [] };

export function companyNews(filings: Filing[]): Filed[] {
  return filings.flatMap((f) => { const t = told(f); return t ? [{ symbol: t.symbol, name: t.name, way: t.way, text: t.title, url: t.url, date: t.date }] : []; })
    .sort((a, b) => Number(!!findStock(b.symbol)) - Number(!!findStock(a.symbol)) || Number(b.way != null) - Number(a.way != null) || b.date.localeCompare(a.date))
    .filter((x, i, a) => a.findIndex((y) => y.symbol === x.symbol) === i).slice(0, 12);
}

/** From the first close after a call was made, so a move that had already happened earns no credit. */
function after(prices: Map<string, Spark>, symbols: string[], from: number, to: number): number | null {
  const moves = symbols.flatMap((s) => {
    const pts = (prices.get(s)?.timestamp ?? []).map((t, i) => [t * 1000 + 6.25 * 3600000, prices.get(s)!.close[i]] as [number, number]).filter(([t, c]) => c > 0 && t >= from && t <= to + DAY / 2);
    return pts.length > 2 ? [(pts.at(-1)![1] / pts[0][1] - 1) * 100] : [];
  });
  return moves.length ? moves.reduce((a, b) => a + b, 0) / moves.length : null;
}
const tradingDays = (from: number, n: number) => { let t = from; while (n > 0) { t += DAY; if (![0, 6].includes(new Date(t + 5.5 * 3600000).getUTCDay())) n--; } return t; };
/** Every call is checked after five trading days against the NIFTY 50. Less than half a percent either way counts as no clear move. */
export function mark(calls: Call[], prices: Map<string, Spark>, now = Date.now()): Call[] {
  return calls.map((c) => {
    if (c.result || Date.parse(c.due) > now) return c;
    const from = Date.parse(c.at), to = Date.parse(c.due);
    const own = after(prices, tracked(c.who), from, to), all = after(prices, ["^NSEI"], from, to);
    if (own == null || all == null) return c;
    const gap = own - all;
    return { ...c, gap, result: Math.abs(gap) < 0.5 ? "flat" : (gap > 0) === (c.way === "up") ? "right" : "wrong" };
  });
}

export async function scan(force = false): Promise<Radar> {
  const old = (await load<Radar>(STATE, true))?.value ?? EMPTY;
  const now = Date.now();
  if (!force && old.scannedAt && now - Date.parse(old.scannedAt) < 15 * 60000) return old;
  const [f, filed] = await Promise.all([feed(), todaysFilings().catch(() => null)]);
  const prices = await sparks([...new Set(["^NSEI", ...old.calls.filter((c) => !c.result).flatMap((c) => tracked(c.who))])], "1mo").catch(() => new Map<string, Spark>());
  const calls = mark(old.calls, prices, now);
  for (const e of f.events) if (e.level !== "low" && e.stage !== "talk") for (const h of e.hits) if (!calls.some((c) => c.who === h.who && !c.result) && !calls.some((c) => c.event === e.kind && c.who === h.who && now - Date.parse(c.at) < 30 * DAY))
    calls.push({ id: `${e.id}-${h.who}-${now}`, event: e.kind, who: h.who, way: h.way, at: new Date(now).toISOString(), due: new Date(tradingDays(now, 5)).toISOString() });
  const radar: Radar = { scannedAt: new Date(now).toISOString(), events: f.events, company: filed ? companyNews(filed) : old.company, calls: calls.slice(-300), sent: old.sent.slice(-400) };
  await save(STATE, radar);
  return radar;
}
export { DRIVERS, industriesOf, touching, type Event };
