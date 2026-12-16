"use client";
import { useEffect, useRef, useState } from "react";
import type { Choice } from "@/lib/resolve.ts";
import type { Why } from "@/lib/explain.ts";
import type { Latest } from "@/lib/latest.ts";
import type { Outlook } from "@/lib/outlook.ts";
import type { Impact, Story } from "@/lib/story.ts";
import type { Facts, Period, Reason } from "@/lib/types.ts";
import { day, rupees, stamp } from "@/lib/text.ts";
import { Arrow, Failed, Loading, Pct, Watch, ago, tone } from "./bits";
import { Details } from "./Details";
import { read, useHoldings, write } from "./holdings";
import { OutlookBody, Position } from "./OutlookView";
import { Checked } from "./RadarView";
import { Reasons } from "./Reasons";
import { Plain } from "./terms";
import { useGet } from "./useGet";

const PARTS: [string, string][] = [["why", "Why it moved"], ["news", "News"], ["past", "Past news"], ["dates", "Dates ahead"], ["next", "What next"], ["about", "About"]];
const enc = encodeURIComponent;

export function StockView({ symbol, name, others, go, calc, own: addOwn }: { symbol: string; name: string; others: Choice[]; go: (q: Choice) => void; calc: (c: Choice) => void; own: (c: Choice) => void }) {
  const [turn, setTurn] = useState(0), again = turn ? `&r=${turn}` : "";
  const facts = useGet<Facts>(`/api/stock?symbol=${enc(symbol)}${again}`, true);
  const why = useGet<Why>(`/api/why?symbol=${enc(symbol)}`);
  const story = useGet<Story>(`/api/story?symbol=${enc(symbol)}`);
  const ahead = useGet<Outlook>(`/api/outlook?symbol=${enc(symbol)}`);
  const inds = story.data?.industries.map((i) => i.key).join(",");
  const news = useGet<Latest>(`/api/news?symbol=${enc(symbol)}${inds ? `&industries=${inds}` : ""}${again}`, true);
  const [held] = useHoldings(), own = held.find((h) => h.symbol === symbol), [more, setMore] = useState(false);
  const seen = useSeen(symbol, news.data), f = facts.data, s = story.data;
  useEffect(() => { const back = () => { if (document.visibilityState === "visible") setTurn(Date.now()); }; document.addEventListener("visibilitychange", back); return () => document.removeEventListener("visibilitychange", back); }, []);
  const sameDay = !!f && day(f.asOf) === day(Date.now()), label: Record<Period, string> = { day: sameDay ? "Today" : "Last day", week: "Week", month: "Month", year: "Year" };
  const jump = (id: string) => document.getElementById(`part-${id}`)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  return (
    <>
      <header className="share">
        <h1>{f?.name ?? s?.name ?? name}</h1>
        {facts.error && !f ? <Failed got={facts} /> : !f ? <Loading rows={1} say="Getting the price" /> : <>
          <p className="price"><b>{rupees(f.price)}</b> <span><Pct n={f.moves[0].stock?.pct} /> {sameDay ? "today" : `on ${day(f.asOf).replace(/ \d{4}$/, "")}`}</span></p>
          {f.stale && <p className="warn">{f.stale}</p>}
        </>}
        {s?.does && <p className="does">{s.does}</p>}
        {others.length > 0 && <p className="small">Not the one you meant? {others.map((o) => <span key={o.symbol}><button className="link" onClick={() => go(o)}>{o.name}</button>{" "}</span>)}</p>}
        {own && f && <Position avg={own.avg} qty={own.qty} price={f.price} />}
        <div className="acts">{own ? <button className="act" onClick={() => calc({ symbol, name: f?.name ?? name })}>Work out a new average</button> : <><Watch c={{ symbol, name: f?.name ?? name }} wide /><button className="act" onClick={() => addOwn({ symbol, name: f?.name ?? name })}>I own this</button></>}</div>
        <Checked busy={news.busy || facts.busy} at={news.data?.checkedAt} load={() => setTurn(Date.now())} />
      </header>
      <nav className="jump" aria-label="On this page">{PARTS.map(([id, t]) => <button key={id} onClick={() => jump(id)}>{t}</button>)}</nav>

      {s && s.line.length > 20 && <Line s={s} own={own?.avg} />}
      {f && <dl className="moves">{f.moves.map((m) => <div key={m.period}><dt>{label[m.period]}</dt><dd><Pct n={m.stock?.pct} short /></dd></div>)}</dl>}

      <h2 id="part-why">Why it moved {sameDay ? "today" : "on the last trading day"}</h2>
      {f && <p><Plain>{f.verdict}</Plain></p>}
      {why.error ? <Failed got={why} /> : !why.data ? <Loading rows={2} say="Reading filings and news" /> : <WhyList w={why.data} />}

      <h2 id="part-news">Latest news</h2>
      {news.error && !news.data ? <Failed got={news} /> : !news.data ? <Loading say="Looking for news" /> : <>
        {news.data.wider.length > 0 && <ul className="wider">{news.data.wider.map((w) => <li key={w.id}><Arrow way={w.way} /><div><b>{w.kind}</b><span>{w.why}</span><a href={w.url} target="_blank" rel="noreferrer">{w.source}, {ago(w.date)}</a></div></li>)}</ul>}
        {news.data.news.length ? <ul className="list">{news.data.news.map((n) => <li key={n.url}><a className="news" href={n.url} target="_blank" rel="noreferrer">{n.title}</a><p className="meta">{seen(n.title) && <b className="new">New</b>}{n.source}, {ago(n.date)}</p></li>)}</ul> : <p className="none">{news.data.newsOk ? "No news about the company itself in the last three weeks." : "News search is not answering right now. Try Refresh."}</p>}
      </>}

      <h2 id="part-past">Past news, major ones</h2>
      {story.error ? <Failed got={story} /> : !s ? <Loading rows={4} say="Going through the past year" /> : <PastNews s={s} />}

      <h2 id="part-dates">Important dates ahead</h2>
      {story.error ? <p className="none">These load with the past news.</p> : !s ? <Loading say="Finding the dates" /> : <ul className="dates">{s.ahead.map((a) => <li key={a.date + a.what}><time>{a.exact ? "" : a.what.startsWith("Union") ? "around " : "by "}{day(a.date)}</time><div><b>{a.what}</b><Level i={a.impact} /><p>{a.why}</p><a href={a.url} target="_blank" rel="noreferrer">{a.source}</a></div></li>)}</ul>}

      <h2 id="part-next">What could happen next</h2>
      {ahead.error ? <Failed got={ahead} /> : !ahead.data ? <Loading rows={2} say="Weighing the good and the bad" /> : <OutlookBody o={ahead.data} />}

      <h2 id="part-about">About this share</h2>
      {!s ? (story.error ? null : <Loading rows={2} say="Getting company details" />) : <>
        {s.guide && <dl className="guide"><dt>What usually lifts it</dt><dd>{s.guide.helps}</dd><dt>What usually pulls it down</dt><dd>{s.guide.hurts}</dd><dt>What to look at in its results</dt><dd>{s.guide.look}</dd></dl>}
        <Profits s={s} />
      </>}
      <button className="more" aria-expanded={more} onClick={() => setMore(!more)}>{more ? "Hide the key numbers" : "Show key numbers and similar companies"}</button>
      {more && <Details symbol={symbol} />}
      {f && <p className="foot-note"><a href={f.priceUrl} target="_blank" rel="noreferrer">Yahoo Finance</a> price as of {stamp(f.asOf)}, up to 15 minutes late. Not advice to buy, hold or sell.</p>}
    </>
  );
}
const Level = ({ i }: { i: Impact }) => <span className={`impact ${i}`}>{i === "High" ? "Matters a lot" : i === "Medium" ? "Matters" : "Matters little"}</span>;

/** Headlines that were not there the last time this share was opened. */
function useSeen(symbol: string, data?: Latest) {
  const before = useRef<string[] | null>(null);
  useEffect(() => { before.current = null; }, [symbol]);
  const key = `seen-${symbol}`;
  if (before.current === null && data) before.current = read<string[]>(key, []);
  useEffect(() => { if (data) write(key, data.news.map((n) => n.title)); }, [data, key]);
  return (t: string) => !!before.current?.length && !before.current.includes(t);
}

function WhyList({ w }: { w: Why }) {
  const today = w.reasons.filter((r) => r.period === "day"), longer = w.reasons.filter((r) => r.period === "week" || r.period === "month");
  const recent = w.filings.filter((f) => Date.parse(w.checkedAt) - Date.parse(f.date) < 9 * 86400000).slice(0, 2).map((f, i): Reason => ({ text: f.text, label: "CONFIRMED", sources: [{ id: `F${i}`, kind: "filing", title: f.text, source: "NSE filing", url: f.url, date: f.date }] }));
  return (
    <>
      {!w.newsOk && <p className="warn">News search is not answering, so reasons may be missing.</p>}
      {today.length > 0 ? <Reasons list={today} /> : <p>No report names a reason yet.{w.trading.length > 0 && " This is what the trading itself shows:"}</p>}
      {w.trading.length > 0 && <ul className="dots">{w.trading.map((t) => <li key={t}>{t}</li>)}</ul>}
      {longer.length > 0 && <><h3>Over the past weeks</h3><Reasons list={longer} /></>}
      {recent.length > 0 && <><h3>What the company told the exchange</h3><Reasons list={recent} /></>}
    </>
  );
}

const short = (d: string) => day(d).replace(/ \d{4}$/, "");
function PastNews({ s }: { s: Story }) {
  const [open, setOpen] = useState<string | null>(null);
  if (!s.past.length) return <p className="none">The price made no big moves in the past year.</p>;
  return <ul className="past">{s.past.map((m) => { const id = m.from + m.to, long = m.from !== m.to; return (
    <li key={id} className={m.pct > 0 ? "rose" : "fell"}>
      <p className="when">{long ? `${m.from.slice(0, 4) === m.to.slice(0, 4) ? short(m.from) : day(m.from)} to ${day(m.to)}` : day(m.to)}</p>
      <p className="what"><b className={tone(m.pct)}>{m.pct > 0 ? "Rose" : "Fell"} {Math.abs(m.pct).toFixed(1)}%</b> {long ? `from ${rupees(m.start)} to ${rupees(m.end)}` : "in one day"}</p>
      <p>{m.text ? m.text : "We found no report that explains this move."}</p>
      {m.text && !m.clear && m.sources.length > 0 && <p className="small">Reported around that time. No report says outright that this moved the price.</p>}
      {m.sources.length > 0 && <><button className="link" aria-expanded={open === id} onClick={() => setOpen(open === id ? null : id)}>{open === id ? "Hide the articles" : m.sources.length > 1 ? `Read the ${m.sources.length} articles` : "Read the article"}</button>
        {open === id && <ul className="sources">{m.sources.map((n) => <li key={n.url}><a href={n.url} target="_blank" rel="noreferrer">{n.title}</a><span>{n.source}, {day(n.date)}</span></li>)}</ul>}</>}
    </li>); })}</ul>;
}

function Profits({ s }: { s: Story }) {
  const q = s.quarters;
  if (q.length < 2) return null;
  const most = Math.max(...q.map((x) => Math.abs(x.profit))), last = q.at(-1)!, old = q.find((x) => Math.abs(Date.parse(last.end) - Date.parse(x.end) - 365 * 86400000) < 10 * 86400000);
  const cr = (n: number) => `${n < 0 ? "−" : ""}₹${Math.abs(Math.round(n / 1e7)).toLocaleString("en-IN")} crore`, ch = old && old.profit > 0 ? (last.profit / old.profit - 1) * 100 : null;
  const mon = (d: Date) => new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" }).format(d).replace("Sept", "Sep");
  const name = (end: string) => { const d = new Date(end); return `${mon(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 2, 1)))}–${mon(d)} ${d.getUTCFullYear()}`; };
  return <><h3>Profit each quarter</h3>{ch != null && <p>The latest three months brought {cr(last.profit)}, <b className={tone(ch)}>{ch >= 0 ? "up" : "down"} {Math.abs(ch).toFixed(0)}%</b> from the same months a year earlier.</p>}
    <table className="profits"><caption className="sr">Profit for each quarter</caption><tbody>{q.map((x) => <tr key={x.end}><th scope="row">{name(x.end)}</th><td><i className={x.profit < 0 ? "loss" : ""} style={{ width: `${Math.max(3, Math.abs(x.profit) / most * 100)}%` }} /></td><td>{cr(x.profit)}</td></tr>)}</tbody></table></>;
}

const H = 210, R = 58, T = 16, B = 28;
function Line({ s, own }: { s: Story; own?: number }) {
  const box = useRef<HTMLDivElement>(null), [W, setW] = useState(354), [at, setAt] = useState<number | null>(null);
  useEffect(() => { const o = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width)))); o.observe(box.current!); return () => o.disconnect(); }, []);
  const p = s.line, lo = Math.min(...p.map((x) => x[1])), hi = Math.max(...p.map((x) => x[1])), pad = (hi - lo) * 0.06 || 1;
  const x = (i: number) => 6 + (i / (p.length - 1)) * (W - 6 - R), y = (v: number) => T + (1 - (v - lo + pad) / (hi - lo + 2 * pad)) * (H - T - B);
  const i = at ?? p.length - 1, dots = s.past.filter((m) => m.from === m.to).flatMap((m) => { const k = p.findIndex((q) => q[0] === m.to); return k > 0 ? [{ m, k }] : []; });
  const near = at != null ? s.past.find((m) => m.from === m.to && m.to === p[i][0]) : null;
  const move = (e: React.PointerEvent<SVGSVGElement>) => { const b = e.currentTarget.getBoundingClientRect(); let k = Math.round((((e.clientX - b.left) / b.width) * W - 6) / (W - 6 - R) * (p.length - 1)); k = Math.max(0, Math.min(p.length - 1, k)); const d = dots.find((q) => Math.abs(q.k - k) <= 2); setAt(d ? d.k : k); };
  return (
    <div className="chart" ref={box}>
      <p className="readout">{day(p[i][0])}: <b>{rupees(p[i][1])}</b>{near && <span className={tone(near.pct)}> {near.pct > 0 ? "rose" : "fell"} {Math.abs(near.pct).toFixed(1)}% that day</span>}</p>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Price over the past year, between ${rupees(lo)} and ${rupees(hi)}`} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setAt(null)}>
        {[lo, hi].map((g) => <g key={g}><line x1={6} x2={W - R} y1={y(g)} y2={y(g)} stroke="var(--line)" /><text x={W - R + 8} y={y(g) + 5}>{Math.round(g).toLocaleString("en-IN")}</text></g>)}
        {own && own > lo && own < hi && Math.min(y(own) - y(hi), y(lo) - y(own)) > 12 && <g><line x1={6} x2={W - R} y1={y(own)} y2={y(own)} stroke="var(--act)" strokeDasharray="5 5" /><text x={W - R + 8} y={y(own) + 5} style={{ fill: "var(--act)" }}>You</text></g>}
        <text x={6} y={H - 6}>{short(p[0][0])}</text><text x={W - R} y={H - 6} textAnchor="end">{short(p.at(-1)![0])}</text>
        <polyline points={p.map((q, k) => `${x(k).toFixed(1)},${y(q[1]).toFixed(1)}`).join(" ")} fill="none" stroke="var(--act)" strokeWidth="2" strokeLinejoin="round" />
        {dots.map(({ m, k }) => <circle key={m.to} cx={x(k)} cy={y(p[k][1])} r="5" fill={m.pct > 0 ? "var(--up)" : "var(--down)"} stroke="var(--ground)" strokeWidth="2" />)}
        {at != null && <><line x1={x(i)} x2={x(i)} y1={T} y2={H - B} stroke="var(--soft)" /><circle cx={x(i)} cy={y(p[i][1])} r="4" fill="var(--ink)" /></>}
      </svg>
      {dots.length > 0 && <p className="small">Dots mark the biggest one-day moves. They are explained under Past news.</p>}
    </div>
  );
}
