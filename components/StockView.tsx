"use client";
import { useState } from "react";
import type { Choice } from "@/lib/resolve.ts";
import type { Why } from "@/lib/explain.ts";
import type { Facts, MoveRow, Period, Reason } from "@/lib/types.ts";
import { day, pct, rupees, stamp } from "@/lib/text.ts";
import { Details } from "./Details";
import type { Outlook } from "@/lib/outlook.ts";
import { useHoldings } from "./holdings";
import { OutlookBody } from "./OutlookView";
import { Reasons } from "./Reasons";
import { Plain } from "./terms";
import { useGet, type Got } from "./useGet";

export const tone = (n: number | null | undefined) => (n == null ? "" : n > 0 ? "up" : n < 0 ? "down" : "");
export const Pct = ({ n }: { n: number | null | undefined }) => (n == null ? <span className="none">no data</span> : <span className={tone(n)}>{pct(n)}</span>);
export const Failed = ({ got }: { got: Got<unknown> }) => <div className="warn" role="alert">{got.error} <button className="link" style={{ color: "inherit" }} onClick={got.retry}>Try again</button></div>;

export function StockView({ symbol, name, others, go }: { symbol: string; name: string; others: Choice[]; go: (q: Choice) => void }) {
  const facts = useGet<Facts>(`/api/stock?symbol=${encodeURIComponent(symbol)}`);
  const why = useGet<Why>(`/api/why?symbol=${encodeURIComponent(symbol)}`);
  const ahead = useGet<Outlook>(`/api/outlook?symbol=${encodeURIComponent(symbol)}`);
  const [held] = useHoldings(), own = held.find((h) => h.symbol === symbol);
  const [more, setMore] = useState(false);
  const f = facts.data;
  const sameDay = !!f && day(f.asOf) === day(Date.now());
  const label: Record<Period, string> = { day: sameDay ? "Today" : "Last day", week: "1 week", month: "1 month", year: "1 year" };
  return (
    <>
      {facts.error ? <><h2 className="say">{name}</h2><Failed got={facts} /></> : !f ? <><h2 className="say">{name}</h2><p className="wait" role="status">Getting the price</p></> : (
        <>
          <h2 className="say">{f.summary}</h2>
          <p className="asof"><a href={f.priceUrl} target="_blank" rel="noreferrer">Yahoo Finance</a> price as of {stamp(f.asOf)}. Can be 15 minutes late.</p>
          {f.stale && <p className="warn">{f.stale}</p>}
          <dl className="moves">{f.moves.map((m) => <div key={m.period}><dt>{label[m.period]}</dt><dd><Pct n={m.stock?.pct} /></dd>{m.stock && <small>from <br />{rupees(m.stock.from)}{m.stock.fromDate && <><br />{day(m.stock.fromDate).replace(/ \d{4}$/, (y) => (m.period === "year" ? y : ""))}</>}</small>}</div>)}</dl>
          <p className="verdict"><Plain>{f.verdict}</Plain></p>
          {f.notes.map((n) => <p key={n} className="small">{n}</p>)}
        </>
      )}
      {others.length > 0 && <p className="small">Not the one you meant? {others.map((o) => <span key={o.symbol}><button className="link" onClick={() => go(o)}>{o.name}</button>{" "}</span>)}</p>}

      <h2 className="part">Why it moved</h2>
      {why.error ? <Failed got={why} /> : !why.data ? <p className="wait" role="status">Reading filings and news</p> : <WhyList w={why.data} label={label} />}

      <h2 className="part">What could happen next</h2>
      {ahead.error ? <Failed got={ahead} /> : !ahead.data ? <p className="wait" role="status">Weighing the good and the bad</p> : <OutlookBody o={ahead.data} holding={own ? { avg: own.avg, qty: own.qty } : null} />}

      <button className="more" aria-expanded={more} onClick={() => setMore(!more)}>{more ? "Hide details" : "Show chart and details"}</button>
      {more && <>{f && <Compared rows={f.moves} name={f.name} sector={f.sectorName} label={label} />}<Details symbol={symbol} /></>}
    </>
  );
}

function WhyList({ w, label }: { w: Why; label: Record<Period, string> }) {
  const periods = (["day", "week", "month", "year"] as Period[]).filter((p) => !w.none.includes(p));
  const recent = w.filings.filter((f) => Date.parse(w.checkedAt) - Date.parse(f.date) < 9 * 86400000).slice(0, 3)
    .map((f, i): Reason => ({ text: f.text, label: "CONFIRMED", sources: [{ id: `F${i}`, kind: "filing", title: f.text, source: "NSE filing", url: f.url, date: f.date }] }));
  return (
    <>
      {!w.newsOk && <p className="warn">News search is not answering, so reasons may be missing.</p>}
      {!w.ai && w.reasons.length > 0 && <p className="small">The AI writer is not available right now. These are the headlines themselves.</p>}
      {!w.none.includes("day") && <section><h4>{label.day}</h4><Reasons list={w.reasons.filter((r) => r.period === "day")} /></section>}
      {w.none.includes("day") && <section><h4>{label.day}</h4><p>No report gives a reason.{w.trading.length > 0 && " This is what the trading shows:"}</p></section>}
      {w.trading.length > 0 && <ul className="dots">{w.trading.map((t) => <li key={t}>{t}</li>)}</ul>}
      {w.around.length > 0 && <><h4>Also in the news</h4><p className="small">No report says these moved the price.</p><ul className="links">{w.around.map((e) => <li key={e.id}><a href={e.url} target="_blank" rel="noreferrer">{e.title}</a> <span className="small">{e.source}, {day(e.date)}</span></li>)}</ul></>}
      {periods.filter((p) => p !== "day").map((p) => <section key={p}><h4>Over {p === "week" ? "the week" : p === "month" ? "the month" : "the year"}</h4><Reasons list={w.reasons.filter((r) => r.period === p)} /></section>)}
      {recent.length > 0 && <><h4>What the company told the exchange</h4><Reasons list={recent} /></>}
      {!w.filingsOk && <p className="small">Official filings could not be checked this time.</p>}
      <p className="asof">Sources checked {stamp(w.checkedAt)}.</p>
    </>
  );
}

const Compared = ({ rows, name, sector, label }: { rows: MoveRow[]; name: string; sector: string | null; label: Record<Period, string> }) => (
  <>
    <h3>Just this stock, or everyone?</h3>
    <div className="scroll"><table className="periods">
      <thead><tr><th scope="col"><span className="sr">Period</span></th><th scope="col">{name}</th>{sector && <th scope="col">{sector}</th>}<th scope="col">NIFTY 50</th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r.period}><th scope="row">{label[r.period]}</th><td><Pct n={r.stock?.pct} /></td>{sector && <td><Pct n={r.sector} /></td>}<td><Pct n={r.nifty} /></td></tr>)}</tbody>
    </table></div>
    {!sector && <p className="small">There is no matching sector index, so this compares with the whole market only.</p>}
  </>
);
