"use client";
import { day, stamp } from "@/lib/text.ts";
import type { Evidence, Reason } from "@/lib/types.ts";
import { LABELS, Plain, useExplain } from "./terms";

export const Source = ({ e }: { e: Evidence }) => <a href={e.url} target="_blank" rel="noreferrer">{e.source}, {e.kind === "filing" ? stamp(e.date) : day(e.date)}</a>;

export function ReasonItem({ r }: { r: Reason }) {
  const explain = useExplain();
  const [name, what] = LABELS[r.label];
  return (
    <li>
      <p><Plain>{r.text}</Plain></p>
      <div className="proof">
        <button className={`stamp ${r.label}`} onClick={() => explain(name, what)}>{name}</button>
        {r.sources.slice(0, 3).map((e) => <Source key={e.id} e={e} />)}
      </div>
    </li>
  );
}
export const Reasons = ({ list }: { list: Reason[] }) => <ul className="reasons">{list.map((r, i) => <ReasonItem key={i} r={r} />)}</ul>;
