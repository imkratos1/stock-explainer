"use client";
import type { Answer } from "@/lib/explain.ts";
import { day, stamp } from "@/lib/text.ts";
import { OutlookBody } from "./OutlookView";
import { Arrow, EventCard } from "./RadarView";
import { Reasons, Source } from "./Reasons";
import { useHoldings } from "./holdings";
import { Failed } from "./StockView";
import { Plain } from "./terms";
import { post, useLoad } from "./useGet";

export function AnswerView({ q, symbols, sectors, before }: { q: string; symbols: string[]; sectors: string[]; before: string }) {
  const got = useLoad<Answer>(() => post("/api/answer", { q, symbols, sectors, before }), q);
  const [held] = useHoldings();
  if (got.error) return <><h2 className="say">{q}</h2><Failed got={got} /></>;
  const a = got.data;
  if (!a) return <><h2 className="say">{q}</h2><p className="wait" role="status">Looking this up</p></>;
  const own = a.outlook && held.find((h) => h.symbol === a.outlook!.facts.symbol);
  return (
    <>
      <h2 className="say">{q}</h2>
      {a.outlook ? (
        <><p className="answer">{a.outlook.facts.summary}</p><OutlookBody o={a.outlook} holding={a.holding ?? (own ? { avg: own.avg, qty: own.qty } : null)} />{a.note && <p className="small">{a.note}</p>}</>
      ) : a.rule ? (
        <><p className="answer">{a.rule.name}: this is what usually happens.</p><ul className="hits card">{a.rule.effects.map((e) => <li key={e.who}><Arrow way={e.way} /><div><b>{e.name}</b><span>{e.why}</span></div></li>)}</ul><p><b>What would change this:</b> {a.rule.changes}</p></>
      ) : a.events ? (
        <><p className="answer">These are the events most likely to matter now.</p>{a.events.map((e) => <EventCard key={e.id} e={e} />)}{a.note && <p className="small">{a.note}</p>}</>
      ) : (
        <>
          {a.note && <p className="answer">{a.note}</p>}
          {a.points.length ? <Reasons list={a.points} /> : (
            <>
              <p className="answer">{a.ai ? "We could not find a clear answer in the sources." : "The AI writer is busy, so here is what we found. Ask again in a minute for a written answer."}</p>
              {a.facts.length > 0 && <ul className="next">{a.facts.map((e) => <li key={e.id}><Plain>{e.title}</Plain> <span className="small"><Source e={e} /></span></li>)}</ul>}
              {a.headlines.length > 0 && <><h3>In the news</h3><ul className="next">{a.headlines.map((e) => <li key={e.id}><a href={e.url} target="_blank" rel="noreferrer">{e.title}</a> <span className="small">{e.source}, {day(e.date)}</span></li>)}</ul></>}
            </>
          )}
        </>
      )}
      <p className="asof">Checked {stamp(a.checkedAt)}.</p>
    </>
  );
}
