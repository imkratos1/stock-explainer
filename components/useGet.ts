"use client";
import { useCallback, useEffect, useRef, useState } from "react";
export type Got<T> = { data?: T; error?: string; busy: boolean; retry: () => void };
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
/** With `keep`, what is on screen stays there while a newer copy of the same thing loads. */
export function useLoad<T>(load: () => Promise<T>, key: string, keep = false): Got<T> {
  const [state, set] = useState<{ data?: T; error?: string; busy: boolean }>({ busy: true });
  const [n, again] = useState(0), same = useRef("");
  useEffect(() => {
    let live = true;
    const thing = key.replace(/[&?](r|industries)=[^&]*/g, ""), hold = keep && same.current === thing;
    same.current = thing;
    set((s) => (hold ? { ...s, busy: true } : { busy: true }));
    load().then((data) => live && set({ data, busy: false }), (e) => live && set((s) => ({ data: hold ? s.data : undefined, error: words(e), busy: false })));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, n]);
  return { ...state, retry: useCallback(() => again((x) => x + 1), []) };
}
export const useGet = <T,>(url: string, keep = false) => useLoad<T>(async () => read<T>(await fetch(url)), url, keep);
