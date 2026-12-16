"use client";
import { useEffect, useRef, useState } from "react";
import { check, health, type Flag, type Holding, type Idea } from "@/lib/checklist.ts";
import { INDUSTRIES } from "@/lib/industries.ts";
import type { Brief, Signs } from "@/lib/outlook.ts";
import type { Choice, Route } from "@/lib/resolve.ts";
import { day, rupees, stamp } from "@/lib/text.ts";
import { AlertsBox } from "./AlertsBox";
import { useHoldings } from "./holdings";
import { LEAN } from "./OutlookView";
import { Arrow } from "./RadarView";
import { Failed, Pct, tone } from "./StockView";
import { post, useGet } from "./useGet";

const NAMES = Object.fromEntries(Object.entries(INDUSTRIES).map(([k, i]) => [k, i.name]));
const whole = (n: number) => "₹" + Math.abs(Math.round(n)).toLocaleString("en-IN");
async function find(q: string): Promise<Choice & { others: Choice[] }> {
  const r = await post<Route>("/api/ask", { q: q.replace(/\?/g, "") });
  if (r.type !== "stock") throw new Error(`We could not find “${q}”. Check the name.`);
  return { symbol: r.symbol, name: r.name, others: r.others };
}
const Flags = ({ list }: { list: Flag[] }) => <ul className="flags">{list.map((f) => <li key={f.title} className={f.level}><b>{f.title}</b><p>{f.text}</p></li>)}</ul>;

export function MineView({ go }: { go: (c: Choice) => void }) {
  const [held, write] = useHoldings(), [adding, setAdding] = useState(false), [edit, setEdit] = useState<Holding | null>(null);
  const symbols = held.map((h) => h.symbol).join(",");
  return (
    <>
      <header className="head"><h1>My stocks</h1><p>Your numbers stay on this phone.</p></header>
      {held.length > 0 ? <List key={symbols} held={held} write={write} go={go} edit={(h) => { setEdit(h); setAdding(true); }} />
        : !adding && <div className="card"><p>Add what you own to see your profit or loss, the outlook, and news that may affect you.</p></div>}
      {adding ? <Add start={edit} done={(h) => { if (h) write(edit ? held.map((x) => (x.symbol === edit.symbol ? h : x)) : [...held.filter((x) => x.symbol !== h.symbol), h]); setAdding(false); setEdit(null); }} remove={edit ? () => { write(held.filter((x) => x.symbol !== edit.symbol)); setAdding(false); setEdit(null); } : undefined} />
        : <button className="more" onClick={() => setAdding(true)}>Add a stock</button>}
      <CheckBox held={held} />
      <AlertsBox held={held} />
    </>
  );
}

function List({ held, write, go, edit }: { held: Holding[]; write: (h: Holding[]) => void; go: (c: Choice) => void; edit: (h: Holding) => void }) {
  const got = useGet<{ stocks: Brief[]; missing: string[] }>(`/api/quotes?symbols=${encodeURIComponent(held.map((h) => h.symbol).join(","))}`);
  const by = new Map(got.data?.stocks.map((s) => [s.symbol, s]));
  // Remember each company's industry and last price, so Radar and the checks can use them.
  useEffect(() => { if (got.data && held.some((h) => { const b = by.get(h.symbol); return b && (b.price !== h.price || b.industries.join() !== h.industries?.join()); })) write(held.map((h) => { const b = by.get(h.symbol); return b ? { ...h, industries: b.industries, price: b.price } : h; })); }, [got.data]); // eslint-disable-line react-hooks/exhaustive-deps
  if (got.error) return <Failed got={got} />;
  const priced = held.flatMap((h) => { const b = by.get(h.symbol); return b ? [{ h, b }] : []; });
  const now = priced.reduce((a, { h, b }) => a + h.qty * b.price, 0), cost = priced.reduce((a, { h }) => a + h.qty * h.avg, 0);
  const today = priced.reduce((a, { h, b }) => a + (b.day == null ? 0 : h.qty * (b.price - b.price / (1 + b.day / 100))), 0);
  const warn = health(held, NAMES);
  return (
    <>
      {got.data ? <div className="total"><p>Worth now</p><b>{whole(now)}</b>
        <p><span className={tone(now - cost)}>{now >= cost ? "Profit" : "Loss"} {whole(now - cost)} ({cost ? ((now / cost - 1) * 100).toFixed(1).replace("-", "−") : 0}%)</span></p><p><span className={tone(today)}>{today >= 0 ? "Up" : "Down"} {whole(today)} on the last trading day</span></p></div>
        : <p className="wait" role="status">Getting prices</p>}
      <ul className="stocks">{held.map((h) => { const b = by.get(h.symbol), gain = b ? (b.price - h.avg) * h.qty : null; return (
        <li key={h.symbol} className="card">
          <div className="row"><button className="link" onClick={() => go(h)}><b>{h.name}</b></button>{b && <b><Pct n={b.day} /></b>}</div>
          {b ? <><div className="row small"><span>{h.qty} shares, bought at {rupees(h.avg)}</span><span>now {rupees(b.price)}</span></div>
            <p><b className={tone(gain)}>{gain! >= 0 ? "Profit" : "Loss"} {whole(gain!)}</b></p>
            <p className={`lean ${LEAN[b.lean][1]}`}>{LEAN[b.lean][0]}</p>
            {b.top && <p className="top-point"><Arrow way={b.top.way} /> {b.top.text}</p>}
            {b.next && <p className="small"><b>{day(b.next.date)}:</b> {b.next.what}</p>}</> : got.data && <p className="none">No price right now.</p>}
          <div className="row"><button className="link" onClick={() => go(h)}>See why</button><button className="link" onClick={() => edit(h)}>Change</button></div>
        </li>); })}</ul>
      {warn.length > 0 && <Flags list={warn} />}
      {got.data && priced[0] && <p className="small">Prices from Yahoo Finance, {stamp(priced[0].b.asOf)}. Can be 15 minutes late.</p>}
    </>
  );
}

function Add({ start, done, remove }: { start: Holding | null; done: (h: Holding | null) => void; remove?: () => void }) {
  const [name, setName] = useState(start?.name ?? ""), [qty, setQty] = useState(start ? String(start.qty) : ""), [avg, setAvg] = useState(start ? String(start.avg) : ""), [note, setNote] = useState(""), [busy, setBusy] = useState(false);
  const top = useRef<HTMLFormElement>(null);
  useEffect(() => { top.current?.scrollIntoView({ block: "center" }); }, []);
  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault(); setNote("");
    const q = Number(qty.replace(/,/g, "")), a = Number(avg.replace(/[₹,\s]/g, ""));
    if (!name.trim()) return setNote("Type the company name.");
    if (!(q > 0)) return setNote("Type how many shares you own.");
    if (!(a > 0)) return setNote("Type the average price you paid for one share.");
    if (start && name === start.name) return done({ ...start, qty: q, avg: a });
    setBusy(true);
    try { const c = await find(name); done({ symbol: c.symbol, name: c.name, qty: q, avg: a }); } catch (e) { setNote((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <form className="card form" onSubmit={submit} ref={top}>
      <h3>{start ? `Change ${start.name}` : "Add a stock"}</h3>
      <label>Company<input value={name} onChange={(e) => setName(e.target.value)} disabled={!!start} autoComplete="off" /></label>
      <div className="two"><label>Shares you own<input value={qty} onChange={(e) => setQty(e.target.value)} inputMode="numeric" autoComplete="off" /></label><label>Average price (₹)<input value={avg} onChange={(e) => setAvg(e.target.value)} inputMode="decimal" autoComplete="off" /></label></div>
      {note && <p className="warn" role="alert">{note}</p>}
      <button className="main" disabled={busy}>{busy ? "Finding it" : "Save"}</button>
      <div className="row"><button type="button" className="link" onClick={() => done(null)}>Cancel</button>{remove && <button type="button" className="link" onClick={remove}>Remove this stock</button>}</div>
    </form>
  );
}

const IDEAS: [Exclude<Idea, null>, string][] = [["tip", "Someone told me"], ["rising", "The price is rising"], ["studied", "I studied the company"]];
function CheckBox({ held }: { held: Holding[] }) {
  const [name, setName] = useState(""), [amount, setAmount] = useState(""), [idea, setIdea] = useState<Idea>(null), [busy, setBusy] = useState(false), [note, setNote] = useState("");
  const [got, setGot] = useState<{ x: Signs; others: Choice[]; amount: number; idea: Idea } | null>(null);
  const run = async (c?: Choice) => {
    const a = Number(amount.replace(/[₹,\s]/g, "")); setNote("");
    if (!c && !name.trim()) return setNote("Type the company name.");
    if (!(a > 0)) return setNote("Type how much money you plan to put in.");
    setBusy(true); setGot(null);
    try { const s = c ? { ...c, others: [] } : await find(name); const r = await fetch(`/api/signs?symbol=${encodeURIComponent(s.symbol)}`), x = await r.json(); if (!r.ok) throw new Error(x.error); setGot({ x, others: s.others, amount: a, idea }); }
    catch (e) { setNote((e as Error).message); } finally { setBusy(false); }
  };
  const out = got && check(got.x, got.amount, held, got.idea);
  const stops = out?.flags.filter((f) => f.level === "stop").length ?? 0;
  return (
    <section className="checkbox" id="check">
      <h2>Check before you buy</h2>
      <p>Catches common mistakes before they cost you.</p>
      <form className="card form" onSubmit={(e) => { e.preventDefault(); run(); }}>
        <label>Company<input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" /></label>
        <label>Money you plan to put in (₹)<input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="numeric" autoComplete="off" /></label>
        <fieldset><legend>Why this one?</legend>{IDEAS.map(([k, t]) => <button type="button" key={k} aria-pressed={idea === k} onClick={() => setIdea(idea === k ? null : k)}>{t}</button>)}</fieldset>
        {note && <p className="warn" role="alert">{note}</p>}
        <button className="main" disabled={busy}>{busy ? "Checking" : "Check it"}</button>
      </form>
      {got && out && <div className="result" role="status">
        <h3>{got.x.name}: {out.flags.length === 0 ? "no common warning signs" : stops ? `stop and think: ${out.flags.length} warning${out.flags.length > 1 ? "s" : ""}` : `${out.flags.length} thing${out.flags.length > 1 ? "s" : ""} to look at first`}</h3>
        {got.others.length > 0 && <p className="small">Not the one you meant? {got.others.slice(0, 3).map((o) => <span key={o.symbol}><button className="link" onClick={() => run(o)}>{o.name}</button> </span>)}</p>}
        {out.worst && <p className="worst">{out.worst}</p>}
        <Flags list={out.flags} />
        <p className="small">{out.flags.length === 0 ? "That does not make it a good buy. It only means these checks found nothing. " : ""}Price {rupees(got.x.price)}, {stamp(got.x.asOf)}. These are fixed checks, not advice.</p>
      </div>}
    </section>
  );
}
