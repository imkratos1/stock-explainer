import type { Bar, Move, MoveRow, Period, Scope, Series } from "./types.ts";
import { PERIODS } from "./types.ts";
import { istDay } from "./text.ts";

const change = (to: number, from: number) => (to / from - 1) * 100;

/** The calendar day we measure back to, counted from the last trading day. */
export function startDay(lastDay: string, period: Period): string {
  const [y, m, d] = lastDay.split("-").map(Number);
  if (period === "week") return new Date(Date.UTC(y, m - 1, d - 7)).toISOString().slice(0, 10);
  const back = period === "month" ? 1 : 12;
  const t = new Date(Date.UTC(y, m - 1 - back, 1));
  const monthEnd = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  t.setUTCDate(Math.min(d, monthEnd));
  return t.toISOString().slice(0, 10);
}

export function moveOver(s: Series, period: Period): Move | null {
  const last = istDay(s.time * 1000);
  const before = s.bars.filter((b) => istDay(b.t * 1000) < last);
  if (period === "day") {
    const bar = before.at(-1);
    const from = s.prevClose ?? bar?.c;
    if (!from || !bar) return s.prevClose ? { pct: change(s.price, s.prevClose), from: s.prevClose, fromDate: "" } : null;
    return { pct: change(s.price, from), from, fromDate: istDay(bar.t * 1000) };
  }
  const start = startDay(last, period);
  const bar = before.filter((b) => istDay(b.t * 1000) <= start).at(-1);
  // A gap of more than 10 days means the history does not reach back far enough.
  if (!bar || Date.parse(start) - Date.parse(istDay(bar.t * 1000)) > 10 * 86400000) return null;
  return { pct: change(s.price, bar.c), from: bar.c, fromDate: istDay(bar.t * 1000) };
}

export const moveRows = (stock: Series, sector: Series | null, nifty: Series | null): MoveRow[] =>
  PERIODS.map((period) => ({
    period, stock: moveOver(stock, period),
    sector: sector ? moveOver(sector, period)?.pct ?? null : null,
    nifty: nifty ? moveOver(nifty, period)?.pct ?? null : null,
  }));

/** Did this stock move alone, or with its sector or the market? Plain arithmetic, no AI. */
export function scopeOf(stock: number, sector: number | null, nifty: number | null): Scope {
  if (Math.abs(stock) < 0.5) return "flat";
  const near = (ref: number) => Math.sign(ref) === Math.sign(stock) && Math.abs(stock - ref) <= Math.max(0.75, Math.abs(stock) * 0.4) && Math.abs(ref) >= 0.3;
  if (sector != null && near(sector)) return nifty != null && near(nifty) ? "market" : "sector";
  if (sector == null && nifty != null && near(nifty)) return "market";
  const ref = sector ?? nifty;
  if (ref != null && Math.sign(ref) === Math.sign(stock) && Math.abs(ref) >= Math.abs(stock) * 0.3) return "partly";
  return "stock";
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
export const average = (bars: Bar[], n: number) => (bars.length < n ? null : mean(bars.slice(-n).map((b) => b.c)));

/** Wilder's 14-day RSI. */
export function rsi(bars: Bar[], n = 14): number | null {
  if (bars.length < n * 3) return null;
  let up = 0, down = 0;
  bars.slice(1).forEach((b, i) => {
    const d = b.c - bars[i].c, u = Math.max(d, 0), w = Math.max(-d, 0);
    if (i < n) { up += u / n; down += w / n; } else { up = (up * (n - 1) + u) / n; down = (down * (n - 1) + w) / n; }
  });
  return down === 0 ? 100 : 100 - 100 / (1 + up / down);
}

/** The days in the last year when the price moved most, biggest first. */
export function bigDays(bars: Bar[], count = 5, least = 2.5) {
  return bars.slice(1).map((b, i) => ({ date: istDay(b.t * 1000), pct: change(b.c, bars[i].c) }))
    .filter((d) => Math.abs(d.pct) >= least).sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct)).slice(0, count);
}
