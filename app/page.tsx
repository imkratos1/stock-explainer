"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Choice, Route } from "@/lib/resolve.ts";
import { AnswerView } from "@/components/AnswerView";
import { MarketView } from "@/components/MarketView";
import { StockView } from "@/components/StockView";
import { Explainer } from "@/components/terms";
import { post } from "@/components/useGet";

type Entry = { id: number; q: string; route: Route; before: string };
const MARKET = "What moved the market today?";
const FIRST: Choice[] = [{ symbol: "RELIANCE.NS", name: "Reliance Industries" }, { symbol: "HDFCBANK.NS", name: "HDFC Bank" }, { symbol: "TCS.NS", name: "Tata Consultancy Services" }];
const KEY = "recent-stocks";
const recent = (): Choice[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; } };

export default function Page() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [mine, setMine] = useState<Choice[]>([]);
  const id = useRef(0), end = useRef<HTMLElement>(null);
  const context = [...entries].reverse().map((e) => (e.route.type === "stock" ? e.route.symbol : e.route.type === "question" && e.route.symbols.length === 1 ? e.route.symbols[0] : null)).find(Boolean) ?? undefined;

  const show = useCallback((q: string, route: Route, fresh = false) => {
    setNote("");
    setText("");
    (document.activeElement as HTMLElement | null)?.blur();
    // A new stock starts a clean page; a follow-up question goes underneath.
    setEntries((old) => [...(fresh || route.type !== "question" ? [] : old.slice(-5)), { id: ++id.current, q, route, before: old.at(-1)?.q ?? "" }]);
    if (route.type === "stock") {
      const c = { symbol: route.symbol, name: route.name };
      const list = [c, ...recent().filter((x) => x.symbol !== c.symbol)].slice(0, 6);
      try { localStorage.setItem(KEY, JSON.stringify(list)); } catch {}
      setMine(list);
    }
  }, []);
  const ask = useCallback(async (q: string, ctx?: string, push = true) => {
    q = q.trim();
    if (!q) return;
    setBusy(true);
    setNote("");
    try {
      const route = q === MARKET ? ({ type: "market" } as Route) : await post<Route>("/api/ask", { q, context: ctx });
      if (route.type === "none") return setNote(`We could not find “${q}” on the NSE or BSE. Check the name, or ask a full question.`);
      if (push) history.pushState(null, "", `?q=${encodeURIComponent(q)}`);
      show(q, route, !push);
    } catch (e) { setNote((e as Error).message); } finally { setBusy(false); }
  }, [show]);
  const go = (c: Choice) => { history.pushState(null, "", `?q=${encodeURIComponent(c.symbol.replace(/\.(NS|BO)$/, ""))}`); show(c.name, { type: "stock", ...c, others: [] }); };

  useEffect(() => {
    setMine(recent());
    const open = () => { const q = new URLSearchParams(location.search).get("q"); if (q) ask(q, undefined, false); else setEntries([]); };
    open();
    addEventListener("popstate", open);
    return () => removeEventListener("popstate", open);
  }, [ask]);
  useEffect(() => { if (entries.length > 1) end.current?.scrollIntoView({ block: "start" }); else scrollTo(0, 0); }, [entries]);

  const box = (placeholder: string) => (
    <form className="box" onSubmit={(e) => { e.preventDefault(); ask(text, context); }}>
      <input value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} aria-label="Stock name or question" maxLength={300} enterKeyHint="go" autoComplete="off" autoCorrect="off" spellCheck={false} />
      <button disabled={busy}>{busy ? "Wait" : "Ask"}</button>
    </form>
  );
  const told = <p role="status">{note}</p>;

  if (!entries.length) return (
    <main className="page home">
      <h1>Why did it move?</h1>
      <p>Type a stock to see what its price did and why. Or ask any question about the market.</p>
      {box("Stock name or question")}
      {note && <div className="warn">{told}</div>}
      <button className="today" onClick={() => ask(MARKET)}>{MARKET}</button>
      <div className="picks"><span>{mine.length ? "Your recent stocks" : "Or try one of these"}</span>{(mine.length ? mine : FIRST).map((c) => <button key={c.symbol} className="link" onClick={() => go(c)}>{c.name}</button>)}</div>
    </main>
  );
  return (
    <Explainer>
      <main className="page">
        <div className="top"><button className="link" onClick={() => { history.pushState(null, "", "/"); setEntries([]); }}>Home</button><span className="small" style={{ alignSelf: "center" }}>Explains moves. Not advice.</span></div>
        {entries.map((e, i) => (
          <section className="entry" key={e.id} ref={i === entries.length - 1 && i > 0 ? end : undefined}>
            {e.route.type === "stock" && <StockView {...e.route} go={go} />}
            {e.route.type === "market" && <MarketView go={go} />}
            {e.route.type === "question" && <AnswerView q={e.q} symbols={e.route.symbols} sectors={e.route.sectors} before={e.before} />}
          </section>
        ))}
      </main>
      <div className="dock">{note && <div className="warn" style={{ margin: "0 auto .75rem", maxWidth: "41.75rem" }}>{told}</div>}{box("Ask more, or type a stock")}</div>
    </Explainer>
  );
}
