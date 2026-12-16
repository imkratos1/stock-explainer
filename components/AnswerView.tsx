"use client";
import type { answer } from "@/lib/explain.ts";
import { day, stamp } from "@/lib/text.ts";
import { Reasons, Source } from "./Reasons";
import { Failed } from "./StockView";
import { Plain } from "./terms";
import { post, useLoad } from "./useGet";

type A = Awaited<ReturnType<typeof answer>>;
export function AnswerView({ q, symbols, sectors, before }: { q: string; symbols: string[]; sectors: string[]; before: string }) {
  const got = useLoad<A>(() => post("/api/answer", { q, symbols, sectors, before }), q);
  if (got.error) return <><h2 className="say">{q}</h2><Failed got={got} /></>;
  const a = got.data;
  return (
    <>
      <h2 className="say">{q}</h2>
      {a?.note && <p style={{ marginTop: "1rem" }}>{a.note}</p>}
      {!a ? <p className="wait" role="status">Looking this up</p> : a.points.length ? <Reasons list={a.points} /> : (
        <>
          <p style={{ marginTop: "1rem" }}>{a.ai ? "We could not find a clear answer in the sources." : "The AI writer is not available right now, so here is what we found. Ask again in a minute for a written answer."}</p>
          {a.facts.length > 0 && <ul className="next">{a.facts.map((e) => <li key={e.id}><Plain>{e.title}</Plain> <span className="small"><Source e={e} /></span></li>)}</ul>}
          {a.headlines.length > 0 && <><h3>In the news</h3><ul className="next">{a.headlines.map((e) => <li key={e.id}><a href={e.url} target="_blank" rel="noreferrer">{e.title}</a> <span className="small">{e.source}, {day(e.date)}</span></li>)}</ul></>}
        </>
      )}
      {a && <p className="asof">Sources checked {stamp(a.checkedAt)}.</p>}
    </>
  );
}
