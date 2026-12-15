"use client";
import { useCallback, useEffect, useState } from "react";
export type Got<T> = { data?: T; error?: string; retry: () => void };
async function read<T>(res: Response): Promise<T> {
  const j = await res.json().catch(() => null);
  if (!res.ok || !j) throw new Error(j?.error ?? "That did not load. Try again in a minute.");
  return j;
}
const words = (e: unknown) => (e instanceof TypeError ? "You seem to be offline. Check your connection and try again." : (e as Error).message);
export const post = async <T,>(url: string, body: unknown): Promise<T> => {
  try { return await read<T>(await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })); }
  catch (e) { throw new Error(words(e)); }
};
export function useLoad<T>(load: () => Promise<T>, key: string): Got<T> {
  const [state, set] = useState<{ data?: T; error?: string }>({});
  const [n, again] = useState(0);
  useEffect(() => {
    let live = true;
    set({});
    load().then((data) => live && set({ data }), (e) => live && set({ error: words(e) }));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, n]);
  return { ...state, retry: useCallback(() => again((x) => x + 1), []) };
}
export const useGet = <T,>(url: string) => useLoad<T>(async () => read<T>(await fetch(url)), url);
