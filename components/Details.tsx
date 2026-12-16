"use client";
import type { details } from "@/lib/explain.ts";
import { day, rupees, stamp } from "@/lib/text.ts";
import { Failed, Pct } from "./bits";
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
