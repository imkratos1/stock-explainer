"use client";
import type { Choice } from "@/lib/resolve.ts";
import type { market } from "@/lib/explain.ts";
import { day, stamp, upDown } from "@/lib/text.ts";
import { ReasonItem, Reasons, Source } from "./Reasons";
import { Failed, Pct } from "./StockView";
import { Plain } from "./terms";
import { useGet } from "./useGet";

type M = Awaited<ReturnType<typeof market>>;
export function MarketView({ go }: { go: (c: Choice) => void }) {
  const got = useGet<M>("/api/market");
  const m = got.data;
  if (got.error) return <><h2 className="say">The market</h2><Failed got={got} /></>;
  if (!m) return <><h2 className="say">What moved the market</h2><p className="wait" role="status">Reading prices, filings and news. This can take 20 seconds</p></>;
  const n = m.indices[0];
  const Movers = ({ title, list }: { title: string; list: M["up"] }) => (
    <><h3>{title}</h3>{list.length === 0 ? <p className="none">None.</p> : <ul className="reasons">{list.map((s) => (
      <li key={s.symbol}><button className="link" onClick={() => go(s)}><b>{s.name}</b></button> <b><Pct n={s.pct} /></b>
        {s.reason ? <ul><ReasonItem r={s.reason} /></ul> : <p className="none">No clear reason found.</p>}</li>))}</ul>}</>
  );
  return (
    <>
      <h2 className="say">{n ? `The market (NIFTY 50) ${upDown(n.pct)} ${m.today ? "today" : `on ${day(m.asOf)}, the last trading day`}.` : "The market"}</h2>
      <p className="asof">Yahoo Finance prices as of {stamp(m.asOf)}. Can be 15 minutes late.</p>
      {m.stale && <p className="warn">{m.stale}</p>}
      <h3>Why</h3>
      {!m.newsOk && <p className="warn">News search is not answering, so reasons may be missing.</p>}
      {!m.ai && m.reasons.length > 0 && <p className="small">The AI writer is not available right now. These are the headlines themselves.</p>}
      {m.reasons.length ? <Reasons list={m.reasons} /> : <p className="none">No clear reason found.</p>}
      <Movers title="Rose the most" list={m.up} />
      <Movers title="Fell the most" list={m.down} />
      <p className="small">Out of {m.counted} of the 50 companies in the NIFTY 50.</p>
      <h3>By sector</h3>
      <table><tbody>{[...m.indices, ...m.sectors].map((s) => <tr key={s.name}><th scope="row">{s.name}</th><td><Pct n={s.pct} /></td></tr>)}</tbody></table>
      {m.backdrop.length > 0 && <><h3>Around the world</h3><ul className="next">{m.backdrop.map((e) => <li key={e.id}><Plain>{e.title}</Plain> <span className="small"><Source e={e} /></span></li>)}</ul></>}
      <h3>What to watch next</h3>
      <ul className="next">{m.next.map((e) => <li key={e.date}><b>{day(e.date)}</b><Plain>{e.what}</Plain> <a className="small" href={e.url} target="_blank" rel="noreferrer">{e.source}</a></li>)}</ul>
      <p className="asof">Sources checked {stamp(m.checkedAt)}.</p>
    </>
  );
}
