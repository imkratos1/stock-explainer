"use client";
import { useMemo, useState } from "react";
import type { Choice, Route } from "@/lib/resolve.ts";
import { STOCKS } from "@/lib/stocks.ts";
import { norm } from "@/lib/text.ts";
import { post } from "./useGet";

/** The exact share if the name is one we know, otherwise the server looks it up. */
export async function find(q: string): Promise<Choice & { others: Choice[] }> {
  const k = norm(q), own = STOCKS.find((s) => [s.name, s.symbol.slice(0, -3), ...s.aliases].some((x) => norm(x) === k));
  if (own) return { symbol: own.symbol, name: own.name, others: [] };
  const r = await post<Route>("/api/ask", { q: q.replace(/\?/g, "") });
  if (r.type !== "stock") throw new Error(`We could not find “${q}”. Check the name.`);
  return { symbol: r.symbol, name: r.name, others: r.others };
}
export function suggest(q: string, limit = 5): Choice[] {
  const k = norm(q);
  if (k.length < 2) return [];
  const rank = (s: (typeof STOCKS)[number]) => { const keys = [s.name, s.symbol.slice(0, -3), ...s.aliases].map(norm); return keys.includes(k) ? -1 : keys.some((x) => x.startsWith(k)) ? (s.nifty50 ? 0 : 0.5) : keys.some((x) => x.includes(` ${k}`)) ? 1 : 9; };
  return STOCKS.map((s) => ({ s, r: rank(s) })).filter((x) => x.r < 9).sort((a, b) => a.r - b.r || a.s.name.length - b.s.name.length).slice(0, limit).map(({ s }) => ({ symbol: s.symbol, name: s.name }));
}
/** A company box that offers names while you type. */
export function Pick({ value, set, label = "Company", chosen, locked, focus }: { value: string; set: (s: string) => void; label?: string; chosen?: (c: Choice) => void; locked?: boolean; focus?: boolean }) {
  const [on, setOn] = useState(false);
  const list = useMemo(() => (on ? suggest(value) : []), [on, value]), show = list.length > 0 && !list.some((c) => c.name === value);
  return (
    <div className="pick"><label>{label}<input value={value} autoFocus={focus} onChange={(e) => { set(e.target.value); setOn(true); }} disabled={locked} autoComplete="off" autoCorrect="off" spellCheck={false} placeholder="Type the first few letters" enterKeyHint="next" /></label>
      {show && <ul>{list.map((c) => <li key={c.symbol}><button type="button" onClick={() => { set(c.name); setOn(false); chosen?.(c); }}>{c.name}</button></li>)}</ul>}</div>
  );
}
