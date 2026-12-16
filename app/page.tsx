"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Choice, Route } from "@/lib/resolve.ts";
import { AnswerView } from "@/components/AnswerView";
import { CalcView } from "@/components/CalcView";
import { MarketView } from "@/components/MarketView";
import { MineView, WatchView } from "@/components/MineView";
import { suggest } from "@/components/Pick";
import { RadarView, useFeed } from "@/components/RadarView";
import { StockView } from "@/components/StockView";
import { Explainer } from "@/components/terms";
import { read, write } from "@/components/holdings";
import { post } from "@/components/useGet";

type Tab = "news" | "mine" | "watch" | "calc";
const TABS: [Tab, string, string, string][] = [
  ["news", "News", "Market news", "M4 5h12v14H4zM16 9h4v8a2 2 0 0 1-4 0M7 9h6M7 12.5h6M7 16h3"],
  ["mine", "My shares", "My shares", "M4 8h16v11H4zM9 8V5h6v3M4 13h16"],
  ["watch", "Watchlist", "Watchlist", "M2.5 12S6 5.5 12 5.5 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12ZM12 9.200a2.800 2.800 0 1 0 0 5.600 2.800 2.800 0 0 0 0-5.600"],
  ["calc", "Calculator", "Calculator", "M5 3h14v18H5zM8 7h8M8.500 12h.01M12 12h.01M15.500 12h.01M8.500 16h.01M12 16h.01M15.500 16h.01"],
];
type Over = { q: string; route: Route | null; note?: string };
const MARKET = "What moved the market today?", TRY = ["Why did Kirloskar Oil Engines fall?", "If oil gets costlier, who gains?", "What could happen to bank shares?"];
const ticker = (s: string) => s.replace(/\.(NS|BO)$/, "");

export default function Page() {
  const [tab, setTab] = useState<Tab>("news"), [seen, setSeen] = useState<Tab[]>(["news"]), [over, setOver] = useState<Over | null>(null), [search, setSearch] = useState(false);
  const [pick, setPick] = useState<Choice | null>(null), [own, setOwn] = useState<Choice | null>(null);
  const state = useFeed(), at = useRef<Record<string, number>>({}), here = useRef("news"), names = useRef(new Map<string, string>());

  const place = (key: string) => { at.current[here.current] = scrollY; here.current = key; requestAnimationFrame(() => scrollTo(0, at.current[key] ?? 0)); };
  /** Everything on screen follows the address, so the phone's Back button always works. */
  const open = useCallback(() => {
    const p = new URLSearchParams(location.search), s = p.get("s"), q = p.get("q"), t = p.get("t") as Tab | null, next = TABS.some((x) => x[0] === t) ? t! : "news";
    setSearch(p.has("find")); setTab(next); setSeen((old) => (old.includes(next) ? old : [...old, next]));
    if (s) { const symbol = /\.(NS|BO)$/.test(s) ? s : `${s}.NS`; setOver({ q: s, route: { type: "stock", symbol, name: names.current.get(symbol) ?? ticker(symbol), others: [] } }); return place(`s${s}`); }
    if (q) {
      setOver({ q, route: q === MARKET ? { type: "market" } : null }); place(`q${q}`);
      if (q !== MARKET) post<Route>("/api/ask", { q }).then((route) => setOver((o) => (o?.q === q ? { q, route, note: route.type === "none" ? `We could not find “${q}”. Check the name, or ask a full question.` : undefined } : o)), (e: Error) => setOver((o) => (o?.q === q ? { q, route: null, note: e.message } : o)));
      return;
    }
    setOver(null); place(next);
  }, []);
  useEffect(() => { history.scrollRestoration = "manual"; open(); addEventListener("popstate", open); return () => removeEventListener("popstate", open); }, [open]);
  const to = (url: string) => { history.pushState({ in: true }, "", url); open(); };
  const go = (c: Choice) => { names.current.set(c.symbol, c.name); delete at.current[`s${ticker(c.symbol)}`]; to(`/?s=${encodeURIComponent(c.symbol.endsWith(".BO") ? c.symbol : ticker(c.symbol))}&t=${tab}`); };
  const ask = (q: string) => { if (q.trim()) to(`/?q=${encodeURIComponent(q.trim())}&t=${tab}`); };
  const show = (t: Tab) => { if (t === tab && !over && !search) return scrollTo({ top: 0, behavior: "smooth" }); to(t === "news" ? "/" : `/?t=${t}`); };
  const back = () => (history.state?.in ? history.back() : show(tab));
  const calc = (c: Choice) => { setPick({ symbol: c.symbol, name: c.name }); delete at.current.calc; show("calc"); };
  const mine = (c: Choice) => { setOwn({ symbol: c.symbol, name: c.name }); delete at.current.mine; show("mine"); };
  const title = TABS.find((x) => x[0] === tab)![2];

  return (
    <Explainer>
      <header className="bar-top"><div>{over || search ? <button className="back" onClick={back}><svg viewBox="0 0 20 20" width="22" height="22" aria-hidden="true"><path d="M12.5 4 6.500 10l6 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>Back</button> : <h1>{title}</h1>}
        {!search && <button className="find" onClick={() => to(`/?find&t=${tab}`)}><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M9 3.500a5.500 5.500 0 1 0 0 11 5.500 5.500 0 0 0 0-11ZM13.200 13.200 17 17" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" /></svg>Find a share</button>}</div></header>
      <main className="page">
        {search && !over && <Find go={go} ask={ask} />}
        {over && <section key={over.q}>
          {over.note ? <><p className="warn" role="status">{over.note}</p><Find go={go} ask={ask} /></> : !over.route ? <p className="wait" role="status">Looking this up</p>
            : over.route.type === "stock" ? <StockView key={over.route.symbol} {...over.route} go={go} calc={calc} own={mine} />
            : over.route.type === "market" ? <MarketView go={go} />
            : over.route.type === "question" ? <AnswerView q={over.q} symbols={over.route.symbols} sectors={over.route.sectors} before="" /> : null}
        </section>}
        {/* Screens stay in place behind a share, so Back returns to the same spot. */}
        <div hidden={!!over || search || tab !== "news"}><RadarView state={state} go={go} market={() => ask(MARKET)} /></div>
        {seen.includes("mine") && <div hidden={!!over || search || tab !== "mine"}><MineView go={go} calc={calc} start={own} clear={() => setOwn(null)} /></div>}
        {seen.includes("watch") && <div hidden={!!over || search || tab !== "watch"}><WatchView go={go} own={mine} /></div>}
        {seen.includes("calc") && <div hidden={!!over || search || tab !== "calc"}><CalcView pick={pick} setPick={setPick} /></div>}
      </main>
      <nav className="tabs" aria-label="Main"><div>{TABS.map(([t, name, , icon]) => <button key={t} aria-current={tab === t && !search ? "page" : undefined} onClick={() => show(t)}><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d={icon} fill="none" stroke="currentColor" strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round" /></svg>{name}</button>)}</div></nav>
    </Explainer>
  );
}

function Find({ go, ask }: { go: (c: Choice) => void; ask: (q: string) => void }) {
  const [text, setText] = useState(""), [old, setOld] = useState<Choice[]>([]);
  useEffect(() => setOld(read<Choice[]>("recent-stocks", [])), []);
  const open = (c: Choice) => { write("recent-stocks", [c, ...old.filter((x) => x.symbol !== c.symbol)].slice(0, 6)); go(c); }, list = suggest(text, 7);
  return (
    <>
      <form className="box" onSubmit={(e) => { e.preventDefault(); if (list.length && !/\s\S+\s/.test(text.trim())) open(list[0]); else ask(text); }}><input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Share name or a question" aria-label="Share name or a question" maxLength={300} enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck={false} /><button>Go</button></form>
      {list.length > 0 && <ul className="found">{list.map((c) => <li key={c.symbol}><button onClick={() => open(c)}>{c.name}</button></li>)}</ul>}
      {!text && <>{old.length > 0 && <><h3>You looked at</h3><ul className="found">{old.map((c) => <li key={c.symbol}><button onClick={() => open(c)}>{c.name}</button></li>)}</ul></>}<h3>Or ask something like</h3><ul className="found">{TRY.map((t) => <li key={t}><button onClick={() => ask(t)}>{t}</button></li>)}</ul></>}
    </>
  );
}
