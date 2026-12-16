"use client";
import { useCallback, useEffect, useState } from "react";
import type { Holding } from "@/lib/checklist.ts";
const KEY = "holdings";
export const readHoldings = (): Holding[] => { try { const x = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(x) ? x : []; } catch { return []; } };
/** Kept only in this browser. Other tabs and screens are told when it changes. */
export function useHoldings(): [Holding[], (next: Holding[]) => void] {
  const [list, set] = useState<Holding[]>([]);
  useEffect(() => { const sync = () => set(readHoldings()); sync(); addEventListener("holdings", sync); addEventListener("storage", sync); return () => { removeEventListener("holdings", sync); removeEventListener("storage", sync); }; }, []);
  const write = useCallback((next: Holding[]) => { try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {} set(next); dispatchEvent(new Event("holdings")); }, []);
  return [list, write];
}
