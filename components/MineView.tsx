"use client";
import { useEffect, useRef, useState } from "react";
import { health, type Holding } from "@/lib/checklist.ts";
import { num } from "@/lib/calc.ts";
import { INDUSTRIES } from "@/lib/industries.ts";
import type { Brief } from "@/lib/outlook.ts";
import type { Choice } from "@/lib/resolve.ts";
import { day, rupees, stamp } from "@/lib/text.ts";
import { Arrow, Failed, Loading, Pct, ago, tone } from "./bits";
import { Flags } from "./CheckView";
import { useHoldings, useWatch } from "./holdings";
import { Pick, find } from "./Pick";
import { Checked } from "./RadarView";
import { useGet } from "./useGet";

const NAMES = Object.fromEntries(Object.entries(INDUSTRIES).map(([k, i]) => [k, i.name]));
const whole = (n: number) => "₹" + Math.abs(Math.round(n)).toLocaleString("en-IN");
type Got = { stocks: Brief[]; missing: string[] };

/** Prices and the newest news for a list of shares, read again whenever the app comes back to the screen. */
function useBriefs(symbols: string[]) {
  const [turn, setTurn] = useState(0), key = symbols.join(",");
  useEffect(() => { const back = () => { if (document.visibilityState === "visible") setTurn(Date.now()); }; document.addEventListener("visibilitychange", back); return () => document.removeEventListener("visibilitychange", back); }, []);
  const got = useGet<Got>(`/api/quotes?symbols=${encodeURIComponent(key)}${turn ? `&r=${turn}` : ""}`, true), at = useRef<string>(undefined);
  if (got.data && !got.busy) at.current ??= new Date().toISOString();
  useEffect(() => { if (got.data) at.current = new Date().toISOString(); }, [got.data]);
  return { got, at: at.current, again: () => setTurn(Date.now()), by: new Map(got.data?.stocks.map((s) => [s.symbol, s])) };
}

/** One share: how it did, the news behind it, and the next date that matters. */
function Card({ c, b, children, go, foot }: { c: Choice; b?: Brief; children?: React.ReactNode; go: (c: Choice) => void; foot: React.ReactNode }) {
  return (
    <li className="card stock">
      <button className="face" onClick={() => go(c)}><span><b>{b?.name ?? c.name}</b>{b && <i>{rupees(b.price)}</i>}</span>{b && <span><b><Pct n={b.day} short /></b><i>week <Pct n={b.week} short /></i></span>}</button>
      {children}
      {b && <div className="brief">
        {b.news ? <p><a className="news" href={b.news.url} target="_blank" rel="noreferrer">{b.news.title}</a><span className="meta">{b.news.source}, {ago(b.news.date)}</span></p> : <p className="none">No news about the company in the last 10 days.</p>}
        {b.wider && <p className="wide"><Arrow way={b.wider.way} /><span><b>{b.wider.kind}.</b> {b.wider.why}</span></p>}
        {b.next && <p className="small"><b>{day(b.next.date)}:</b> {b.next.what}</p>}
      </div>}
      <div className="ends"><button className="link" onClick={() => go(c)}>Full story</button>{foot}</div>
    </li>
  );
}

export function MineView({ go, calc, start, clear }: { go: (c: Choice) => void; calc: (c: Choice) => void; start: Choice | null; clear: () => void }) {
  const [held, put] = useHoldings(), watch = useWatch(), [edit, setEdit] = useState<Holding | Choice | null>(null), [adding, setAdding] = useState(false);
  useEffect(() => { if (start) { setEdit(start); setAdding(true); } }, [start]);
  const close = () => { setAdding(false); setEdit(null); clear(); };
  const save = (h: Holding) => { put(held.some((x) => x.symbol === h.symbol) ? held.map((x) => (x.symbol === h.symbol ? { ...x, ...h } : x)) : [...held, h]); if (watch.has(h.symbol)) watch.toggle(h); close(); };
  const form = adding && <Add key={edit?.symbol ?? "new"} start={edit} done={save} cancel={close} remove={edit && held.some((x) => x.symbol === edit.symbol) ? () => { put(held.filter((x) => x.symbol !== edit.symbol)); close(); } : undefined} />;
  return (
    <>
      {form}
      {held.length > 0 ? <Held held={held} put={put} go={go} calc={calc} edit={(h) => { setEdit(h); setAdding(true); }} />
        : !adding && <div className="empty"><h2>Add the shares you own</h2><p>You will see your profit or loss, why each share moved, its news, and the dates to watch. What you type stays on this phone.</p></div>}
      {!adding && <button className="main" onClick={() => { setEdit(null); setAdding(true); }}>Add a share you own</button>}
    </>
  );
}
function Held({ held, put, go, calc, edit }: { held: Holding[]; put: (h: Holding[]) => void; go: (c: Choice) => void; calc: (c: Choice) => void; edit: (h: Holding) => void }) {
  const { got, at, again, by } = useBriefs(held.map((h) => h.symbol));
  // Remember each company's industry and last price, so News and the checks can use them.
  useEffect(() => { if (got.data && held.some((h) => { const b = by.get(h.symbol); return b && (b.price !== h.price || b.industries.join() !== h.industries?.join()); })) put(held.map((h) => { const b = by.get(h.symbol); return b ? { ...h, industries: b.industries, price: b.price } : h; })); }, [got.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const priced = held.flatMap((h) => { const b = by.get(h.symbol); return b ? [{ h, b }] : []; });
  const now = priced.reduce((a, { h, b }) => a + h.qty * b.price, 0), cost = priced.reduce((a, { h }) => a + h.qty * h.avg, 0), today = priced.reduce((a, { h, b }) => a + (b.day == null ? 0 : h.qty * (b.price - b.price / (1 + b.day / 100))), 0);
  const warn = health(held, NAMES);
  return (
    <>
      <Checked busy={got.busy} at={at} load={again} />
      {got.error && <Failed got={got} />}
      {priced.length > 0 ? <section className="total"><p>Worth now</p><b>{whole(now)}</b><dl><div><dt>{now >= cost ? "Profit" : "Loss"} so far</dt><dd className={tone(now - cost)}>{whole(now - cost)} ({cost ? Math.abs((now / cost - 1) * 100).toFixed(1) : 0}%)</dd></div><div><dt>Last trading day</dt><dd className={tone(today)}>{today >= 0 ? "Up" : "Down"} {whole(today)}</dd></div></dl></section> : !got.error && <Loading rows={3} say="Getting prices and news" />}
      <ul className="stocks">{held.map((h) => { const b = by.get(h.symbol), gain = b ? (b.price - h.avg) * h.qty : null; return (
        <Card key={h.symbol} c={h} b={b} go={go} foot={<><button className="link" onClick={() => calc(h)}>New average</button><button className="link" onClick={() => edit(h)}>Change</button></>}>
          <p className="hold">{h.qty.toLocaleString("en-IN")} shares at {rupees(h.avg)}{gain != null && <b className={tone(gain)}>{gain >= 0 ? "Profit" : "Loss"} {whole(gain)}</b>}</p>
        </Card>); })}</ul>
      {warn.length > 0 && <Flags list={warn} />}
      {priced[0] && <p className="foot-note">Prices from Yahoo Finance, {stamp(priced[0].b.asOf)}, up to 15 minutes late. Your numbers stay on this phone.</p>}
    </>
  );
}

export function WatchView({ go, own }: { go: (c: Choice) => void; own: (c: Choice) => void }) {
  const w = useWatch(), [name, setName] = useState(""), [note, setNote] = useState(""), [busy, setBusy] = useState(false);
  const add = async (c?: Choice) => {
    setNote("");
    if (!c && !name.trim()) return setNote("Type the company name.");
    setBusy(true);
    try { const x = c ?? (await find(name)); if (w.has(x.symbol)) setNote(`${x.name} is already here.`); else w.toggle(x); setName(""); } catch (e) { setNote((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <>
      <form className="addbar" onSubmit={(e) => { e.preventDefault(); add(); }}><Pick label="Add a share to watch" value={name} set={setName} chosen={add} /><button className="main" disabled={busy}>{busy ? "Adding" : "Add"}</button></form>
      {note && <p className="warn" role="alert">{note}</p>}
      {w.list.length ? <Watched w={w} go={go} own={own} /> : <div className="empty"><h2>Shares you are thinking about</h2><p>Add a name above, or tap the + next to any share in the news. Each one gets its own news, reasons and dates.</p></div>}
    </>
  );
}
function Watched({ w, go, own }: { w: ReturnType<typeof useWatch>; go: (c: Choice) => void; own: (c: Choice) => void }) {
  const { got, at, again, by } = useBriefs(w.list.map((h) => h.symbol));
  return (
    <>
      <Checked busy={got.busy} at={at} load={again} />
      {got.error && <Failed got={got} />}
      {!got.data && !got.error && <Loading rows={2} say="Getting prices and news" />}
      {got.data && <ul className="stocks">{w.list.map((c) => <Card key={c.symbol} c={c} b={by.get(c.symbol)} go={go} foot={<><button className="link" onClick={() => own(c)}>I bought it</button><button className="link" onClick={() => w.toggle(c)}>Remove</button></>} />)}</ul>}
    </>
  );
}

function Add({ start, done, cancel, remove }: { start: Holding | Choice | null; done: (h: Holding) => void; cancel: () => void; remove?: () => void }) {
  const old = start && "qty" in start ? start : null;
  const [name, setName] = useState(start?.name ?? ""), [qty, setQty] = useState(old ? String(old.qty) : ""), [avg, setAvg] = useState(old ? String(old.avg) : ""), [note, setNote] = useState(""), [busy, setBusy] = useState(false);
  const top = useRef<HTMLFormElement>(null);
  useEffect(() => { top.current?.scrollIntoView({ block: "start" }); }, []);
  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault(); setNote("");
    const q = num(qty), a = num(avg);
    if (!name.trim()) return setNote("Type the company name.");
    if (!(q > 0)) return setNote("Type how many shares you own.");
    if (!(a > 0)) return setNote("Type the average price you paid for one share.");
    if (start) return done({ symbol: start.symbol, name: start.name, qty: q, avg: a });
    setBusy(true);
    try { const c = await find(name); done({ symbol: c.symbol, name: c.name, qty: q, avg: a }); } catch (e) { setNote((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <form className="card form" onSubmit={submit} ref={top}>
      <h3>{old ? `Change ${old.name}` : start ? `Add ${start.name}` : "Add a share you own"}</h3>
      {!start && <Pick value={name} set={setName} />}
      <div className="two"><label>How many shares<input value={qty} onChange={(e) => setQty(e.target.value)} inputMode="numeric" autoComplete="off" /></label><label>Average price (₹)<input value={avg} onChange={(e) => setAvg(e.target.value)} inputMode="decimal" autoComplete="off" /></label></div>
      <p className="small">Both are in your broker app, such as Kite or Groww, under Holdings.</p>
      {note && <p className="warn" role="alert">{note}</p>}
      <button className="main" disabled={busy}>{busy ? "Finding it" : "Save"}</button>
      <div className="ends"><button type="button" className="link" onClick={cancel}>Cancel</button>{remove && <button type="button" className="link" onClick={remove}>Remove this share</button>}</div>
    </form>
  );
}
