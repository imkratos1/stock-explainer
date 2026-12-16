"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Choice, Route } from "@/lib/resolve.ts";
import { AnswerView } from "@/components/AnswerView";
import { MarketView } from "@/components/MarketView";
import { MineView } from "@/components/MineView";
import { RadarView } from "@/components/RadarView";
import { StockView } from "@/components/StockView";
import { Explainer } from "@/components/terms";
import { post } from "@/components/useGet";

type Entry = { id: number; q: string; route: Route; before: string };
const MARKET = "What moved the market today?";
type Tab = "radar" | "mine" | "ask";
const TABS: [Tab, string][] = [["radar", "Radar"], ["mine", "My stocks"], ["ask", "Ask"]];
const TRY = ["If oil gets costlier, who gains?", "What could happen to bank stocks?", "Is Reliance worth holding?"];
const FIRST: Choice[] = [{ symbol: "RELIANCE.NS", name: "Reliance Industries" }, { symbol: "HDFCBANK.NS", name: "HDFC Bank" }, { symbol: "TCS.NS", name: "Tata Consultancy Services" }];
const KEY = "recent-stocks";
const recent = (): Choice[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; } };

export default function Page() {
  const [tab, setTab] = useState<Tab>("radar"), [focus, setFocus] = useState<string | null>(null);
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
    setTab("ask");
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
    const open = () => {
      const p = new URLSearchParams(location.search), q = p.get("q"), t = p.get("t");
      setFocus(p.get("e"));
      if (q) { setTab("ask"); return void ask(q, undefined, false); }
      setEntries([]);
      setTab(t === "mine" || t === "ask" ? t : "radar");
    };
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
  const pick = (t: Tab) => { setNote(""); setEntries([]); setFocus(null); setTab(t); history.pushState(null, "", t === "radar" ? "/" : `/?t=${t}`); scrollTo(0, 0); };
  const told = <p role="status">{note}</p>;

  return (
    <Explainer>
      <main className="page">
        {tab === "radar" && <RadarView go={go} market={() => ask(MARKET)} focus={focus} />}
        {tab === "mine" && <MineView go={go} />}
        {tab === "ask" && !entries.length && (
          <>
            <header className="head"><h1>Ask</h1><p>Type a stock, or ask anything in your own words.</p></header>
            <div className="picks"><span>For example</span>{TRY.map((t) => <button key={t} className="try" onClick={() => ask(t)}>{t}</button>)}</div>
            <div className="picks"><span>{mine.length ? "You looked at" : "Or look at a stock"}</span>{(mine.length ? mine : FIRST).map((c) => <button key={c.symbol} className="link" onClick={() => go(c)}>{c.name}</button>)}</div>
          </>
        )}
        {tab === "ask" && entries.map((e, i) => (
          <section className="entry" key={e.id} ref={i === entries.length - 1 && i > 0 ? end : undefined}>
            {e.route.type === "stock" && <StockView {...e.route} go={go} />}
            {e.route.type === "market" && <MarketView go={go} />}
            {e.route.type === "question" && <AnswerView q={e.q} symbols={e.route.symbols} sectors={e.route.sectors} before={e.before} />}
          </section>
        ))}
      </main>
      <div className="dock">
        {tab === "ask" && <div className="ask">{note && <div className="warn">{told}</div>}{box(entries.length ? "Ask more, or type a stock" : "Stock name or question")}</div>}
        <nav className="tabs" aria-label="Main">{TABS.map(([t, name]) => <button key={t} aria-current={tab === t ? "page" : undefined} onClick={() => pick(t)}>{name}</button>)}</nav>
      </div>
    </Explainer>
  );
}
