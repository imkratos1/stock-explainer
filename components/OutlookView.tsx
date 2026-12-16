"use client";
import type { Outlook, Point } from "@/lib/outlook.ts";
import { day, pct, rupees } from "@/lib/text.ts";
import { Arrow } from "./RadarView";
import { tone } from "./StockView";
import { Plain } from "./terms";

export const LEAN: Record<Outlook["lean"], [string, string]> = { positive: ["More going for it than against it", "up"], negative: ["More going against it than for it", "down"], mixed: ["Mixed: points both ways", ""] };
const List = ({ title, list, way, none }: { title: string; list: Point[]; way: "up" | "down"; none: string }) => (
  <><h3>{title}</h3>{list.length ? <ul className="hits card">{list.map((p) => <li key={p.text}><Arrow way={way} /><div><span className="plain"><Plain>{p.text}</Plain></span>{p.source && <a className="small" href={p.source.url} target="_blank" rel="noreferrer">{p.source.name}{p.source.date ? `, ${day(p.source.date)}` : ""}</a>}</div></li>)}</ul> : <p className="none">{none}</p>}</>
);
export function Position({ avg, qty, price }: { avg: number; qty: number | null; price: number }) {
  const gain = (price / avg - 1) * 100, money = qty ? (price - avg) * qty : null, need = (avg / price - 1) * 100;
  return <p className="position">You bought at {rupees(avg)}{qty ? ` (${qty} shares)` : ""}. At {rupees(price)} you are <b className={tone(gain)}>{gain >= 0 ? "up" : "down"} {Math.abs(gain).toFixed(1)}%{money != null && `, ${rupees(Math.abs(money))}`}</b>.{gain < 0 && ` It has to rise ${need.toFixed(1)}% to reach your price.`}</p>;
}
export function OutlookBody({ o, holding }: { o: Outlook; holding?: { avg: number; qty: number | null } | null }) {
  const [say, cls] = LEAN[o.lean];
  return (
    <>
      <p className={`lean ${cls}`}>{say}</p>
      {holding && <Position {...holding} price={o.facts.price} />}
      <List title="What could lift it" list={o.good} way="up" none="Nothing clear found." />
      <List title="What could pull it down" list={o.bad} way="down" none="Nothing clear found." />
      {o.signs.worst && <p className="small">How rough it gets: in the past year it fell as much as {Math.abs(o.signs.worst.pct).toFixed(0)}% from a high. On a normal day it moves about {o.signs.swing.toFixed(1)}%.</p>}
      <h3>What would change this</h3>
      <ul className="links">{o.changes.map((c) => <li key={c}>{c}</li>)}{o.next.map((n) => <li key={n.date + n.what}><b>{day(n.date)}:</b> {n.what} <a className="small" href={n.url} target="_blank" rel="noreferrer">{n.source}</a></li>)}</ul>
      {!o.ai && <p className="small">The AI news reader is busy, so recent news about the company may be missing. Ask again in a minute.</p>}
      <p className="small">The good and bad points are weighed by simple fixed rules. This is not advice to buy, hold or sell.</p>
    </>
  );
}
export { pct };
