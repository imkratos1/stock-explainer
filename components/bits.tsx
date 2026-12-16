"use client";
import type { Way } from "@/lib/drivers.ts";
import type { Choice } from "@/lib/resolve.ts";
import { day, pct, stamp } from "@/lib/text.ts";
import { useHoldings, useWatch } from "./holdings";
import type { Got } from "./useGet";

export const tone = (n: number | null | undefined) => (n == null ? "" : n > 0 ? "up" : n < 0 ? "down" : "");
export const Pct = ({ n, short }: { n: number | null | undefined; short?: boolean }) => (n == null ? <span className="none">no data</span> : <span className={tone(n)}>{short ? pct(n).replace(/(\.\d)\d%/, "$1%") : pct(n)}</span>);
export const Failed = ({ got }: { got: Pick<Got<unknown>, "error" | "retry"> }) => <div className="warn" role="alert">{got.error} <button className="link" style={{ color: "inherit" }} onClick={got.retry}>Try again</button></div>;
export const Arrow = ({ way }: { way: Way }) => <svg className={`arrow ${way}`} viewBox="0 0 20 20" width="20" height="20" role="img" aria-label={way === "up" ? "Likely to help" : "Likely to hurt"}><path d={way === "up" ? "M10 3 18 16H2Z" : "M10 17 2 4h16Z"} fill="currentColor" /></svg>;
export function ago(iso: string, now = Date.now()) {
  const m = Math.max(0, Math.round((now - Date.parse(iso)) / 60000));
  return m < 2 ? "just now" : m < 60 ? `${m} min ago` : m < 24 * 60 ? `${Math.round(m / 60)} hr ago` : m < 48 * 60 ? "yesterday" : day(iso);
}
/** Adds to or removes from the watchlist without leaving the page. */
export function Watch({ c, wide }: { c: Choice; wide?: boolean }) {
  const w = useWatch(), [held] = useHoldings(), on = w.has(c.symbol);
  if (held.some((h) => h.symbol === c.symbol)) return wide ? null : <span className="own" title="In My shares">Yours</span>;
  return <button className={`watch${wide ? " wide" : ""}`} aria-pressed={on} aria-label={on ? `Remove ${c.name} from watchlist` : `Add ${c.name} to watchlist`} onClick={() => w.toggle(c)}>
    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d={on ? "M4 10.5 8.5 15 16 5.5" : "M10 4v12M4 10h12"} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>{wide && (on ? "In your watchlist" : "Add to watchlist")}</button>;
}
export const Loading = ({ rows = 3, say }: { rows?: number; say: string }) => <div className="loading" role="status"><span className="sr">{say}</span>{Array.from({ length: rows }, (_, i) => <div key={i} aria-hidden="true" />)}</div>;
export { stamp };
