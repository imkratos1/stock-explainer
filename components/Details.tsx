"use client";
import { useEffect, useRef, useState } from "react";
import type { details } from "@/lib/explain.ts";
import { day, rupees, stamp } from "@/lib/text.ts";
import { Failed, Pct } from "./StockView";
import { useGet } from "./useGet";

type D = Awaited<ReturnType<typeof details>>;
const crore = (n: number) => `₹${Math.round(n / 1e7).toLocaleString("en-IN")} crore`;

export function Details({ symbol }: { symbol: string }) {
  const got = useGet<D>(`/api/details?symbol=${encodeURIComponent(symbol)}`);
  if (got.error) return <Failed got={got} />;
  if (!got.data) return <p className="wait" role="status" style={{ marginTop: "1rem" }}>Getting the details</p>;
  const d = got.data, n = d.numbers;
  const rows: [string, string, string][] = n ? [
    ["Market value", n.marketCap ? crore(n.marketCap) : "", "What all the shares are worth together."],
    ["Profit for the year", n.profit != null ? crore(n.profit) : "", n.profitGrowth != null ? `${n.profitGrowth >= 0 ? "Up" : "Down"} ${Math.abs(n.profitGrowth).toFixed(1)}% on the year before.` : ""],
    ["Price to earnings (P/E)", n.pe ? n.pe.toFixed(1) : n.loss ? "Made a loss" : "", "Rupees paid for each ₹1 of yearly profit."],
    ["Price to book (P/B)", n.pb ? n.pb.toFixed(1) : "", "Share price against the company's net worth per share."],
    ["Return on equity", n.roe != null ? `${n.roe.toFixed(1)}%` : "", "Yearly profit against the owners' money in the company."],
    ["Debt to equity", n.debtEquity != null ? n.debtEquity.toFixed(2) : "", "Borrowed money for each ₹1 of owners' money."],
  ] : [];
  return (
    <>
      <h3>Price and events, past year</h3>
      <Chart d={d} />
      <h3>Key numbers</h3>
      {n ? <><table><tbody>{rows.filter((r) => r[1]).map(([a, b, c]) => <tr key={a}><th scope="row">{a}<br /><span className="small">{c}</span></th><td>{b}</td></tr>)}</tbody></table>
        <p className="asof">From <a href={`https://finance.yahoo.com/quote/${encodeURIComponent(symbol)}/financials`} target="_blank" rel="noreferrer">Yahoo Finance</a>: accounts for the year ended {day(n.yearEnd)}, price as of {stamp(d.asOf)}.</p></> : <p className="none">No company accounts found for this stock.</p>}
      {d.peers.length > 0 && <><h3>Against similar companies</h3><div className="scroll"><table>
        <thead><tr><th scope="col">Company</th><th scope="col">Last day</th><th scope="col">1 year</th><th scope="col">P/E</th></tr></thead>
        <tbody>{[d.self, ...d.peers].map((p, i) => <tr key={p.name}><th scope="row">{i ? p.name : <b>{p.name}</b>}</th><td><Pct n={p.day} /></td><td><Pct n={p.year} /></td><td>{p.pe ? p.pe.toFixed(1) : "no data"}</td></tr>)}</tbody>
      </table></div><p className="asof">Prices as of {stamp(d.asOf)}. P/E uses each company's last full-year profit.</p></>}
      <h3>Price levels</h3>
      <table><tbody>{d.levels.map((l) => <tr key={l.name}><th scope="row">{l.name}<br /><span className="small">{l.note}</span></th><td>{l.value}</td></tr>)}</tbody></table>
      <h3>On the NSE website</h3>
      <p className="small">The exchange does not let other sites copy this data, so these open its own pages.</p>
      <ul>{d.official.map((o) => <li key={o.what}><a href={o.url} target="_blank" rel="noreferrer">{o.what}</a></li>)}</ul>
    </>
  );
}

const H = 280, L = 8, R = 64, T = 14, B = 30;
function Chart({ d }: { d: D }) {
  const [months, setMonths] = useState(12);
  const [at, setAt] = useState<number | null>(null);
  const [on, setOn] = useState<string | null>(null);
  const list = useRef<HTMLUListElement>(null), frame = useRef<HTMLDivElement>(null);
  // Draw at the real width so the labels stay readable on a phone.
  const [W, setW] = useState(354);
  useEffect(() => { const o = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width)))); o.observe(frame.current!); return () => o.disconnect(); }, []);
  const last = d.chart.at(-1)![0];
  const from = new Date(Date.parse(last) - months * 30.5 * 86400000).toISOString().slice(0, 10);
  const pts = months === 12 ? d.chart : d.chart.filter(([t]) => t >= from);
  const lo = Math.min(...pts.map((p) => p[1])), hi = Math.max(...pts.map((p) => p[1])), pad = (hi - lo) * 0.06 || 1;
  const x = (i: number) => L + (i / Math.max(1, pts.length - 1)) * (W - L - R);
  const y = (v: number) => T + (1 - (v - lo + pad) / (hi - lo + 2 * pad)) * (H - T - B);
  const index = new Map(pts.map((p, i) => [p[0], i]));
  const shown = d.events.filter((e) => index.has(e.date));
  const grid = [lo, (lo + hi) / 2, hi];
  const pick = (key: string) => { setOn(key); list.current?.querySelector(`[data-key="${key}"]`)?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };
  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    setAt(Math.max(0, Math.min(pts.length - 1, Math.round((((e.clientX - b.left) / b.width) * W - L) / (W - L - R) * (pts.length - 1)))));
  };
  const i = at != null && at < pts.length ? at : pts.length - 1;
  return (
    <>
      <div className="ranges" role="group" aria-label="Chart period">{[[1, "1 month"], [6, "6 months"], [12, "1 year"]].map(([m, t]) => <button key={m} aria-pressed={months === m} onClick={() => { setMonths(m as number); setAt(null); }}>{t}</button>)}</div>
      <div className="chart" ref={frame}>
        <p className="readout">{day(pts[i][0])}: <b>{rupees(pts[i][1])}</b></p>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Closing price from ${day(pts[0][0])} to ${day(last)}, between ${rupees(lo)} and ${rupees(hi)}. Events are listed below.`} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setAt(null)}>
          {grid.map((g) => <g key={g}><line x1={L} x2={W - R} y1={y(g)} y2={y(g)} stroke="var(--line)" /><text x={W - R + 8} y={y(g) + 5}>{Math.round(g).toLocaleString("en-IN")}</text></g>)}
          <text x={L} y={H - 6}>{day(pts[0][0])}</text><text x={W - R} y={H - 6} textAnchor="end">{day(last)}</text>
          <polyline points={pts.map((p, k) => `${x(k).toFixed(1)},${y(p[1]).toFixed(1)}`).join(" ")} fill="none" stroke="var(--act)" strokeWidth="2.5" strokeLinejoin="round" />
          {at != null && <line x1={x(i)} x2={x(i)} y1={T} y2={H - B} stroke="var(--soft)" />}
          {at != null && <circle cx={x(i)} cy={y(pts[i][1])} r="4" fill="var(--ink)" />}
          {shown.map((e, k) => { const j = index.get(e.date)!, cx = x(j), cy = y(pts[j][1]), key = `${e.date}-${d.events.indexOf(e)}`; return (
            <g key={k} onClick={() => pick(key)} style={{ cursor: "pointer" }}>
              <circle cx={cx} cy={cy} r="18" fill="transparent" />
              {e.kind === "move" ? <circle cx={cx} cy={cy} r="7" fill="var(--paper)" stroke="var(--act)" strokeWidth="3.5" /> : <rect x={cx - 6} y={cy - 6} width="12" height="12" fill="var(--act)" stroke="var(--paper)" strokeWidth="2" />}
            </g>); })}
        </svg>
      </div>
      <p className="small"><i className="mark move" />Big one-day move <i className="mark" style={{ marginLeft: "1rem" }} />Company filing</p>
      {d.filingsFrom === null && <p className="small">{d.filingsOk ? "No company filings saved for this stock yet. Filings are collected from the day this app went live." : "Company filings could not be loaded this time."}</p>}
      <ul className="events" ref={list}>{d.events.map((e, k) => { const key = `${e.date}-${k}`; return (
        <li key={key} data-key={key} data-on={on === key}><i className={`mark ${e.kind}`} /><b>{day(e.date)}</b><br />{e.title}
          {e.items.length ? e.items.map((n) => <div key={n.url} className="small"><a href={n.url} target="_blank" rel="noreferrer">{n.title}</a> ({n.source}, {e.kind === "filing" ? stamp(n.date) : day(n.date)})</div>) : <div className="small">No clear reason found.</div>}</li>); })}</ul>
    </>
  );
}
