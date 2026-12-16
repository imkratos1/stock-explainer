"use client";
import { useCallback, useEffect, useState } from "react";
import type { Holding } from "@/lib/checklist.ts";
import type { Choice } from "@/lib/resolve.ts";

export const read = <T,>(key: string, empty: T): T => { try { const x = JSON.parse(localStorage.getItem(key) ?? "null"); return x ?? empty; } catch { return empty; } };
export const write = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };
/** Kept only in this browser. Other tabs and screens are told when it changes. */
function useKept<T>(key: string): [T[], (next: T[]) => void] {
  const [list, set] = useState<T[]>([]);
  useEffect(() => { const sync = () => { const x = read<T[]>(key, []); set(Array.isArray(x) ? x : []); }; sync(); addEventListener(key, sync); addEventListener("storage", sync); return () => { removeEventListener(key, sync); removeEventListener("storage", sync); }; }, [key]);
  const put = useCallback((next: T[]) => { write(key, next); set(next); dispatchEvent(new Event(key)); }, [key]);
  return [list, put];
}
export const useHoldings = () => useKept<Holding>("holdings");
export function useWatch() {
  const [list, put] = useKept<Choice>("watchlist");
  return { list, has: (s: string) => list.some((x) => x.symbol === s), toggle: (c: Choice) => put(list.some((x) => x.symbol === c.symbol) ? list.filter((x) => x.symbol !== c.symbol) : [{ symbol: c.symbol, name: c.name }, ...list].slice(0, 30)), put };
}
