"use client";
import { useEffect, useState } from "react";
import type { Choice } from "@/lib/resolve.ts";
import type { Ahead, Event, view } from "@/lib/radar.ts";
import { day, pct, time } from "@/lib/text.ts";
import { useHoldings } from "./holdings";
import { Failed, tone } from "./StockView";
import { Plain, useExplain } from "./terms";
import { useGet } from "./useGet";

type R = Awaited<ReturnType<typeof view>>;
type Ev = R["events"][number];
export const ago = (iso: string) => { const h = (Date.now() - Date.parse(iso)) / 3600000; return h < 1 ? "just now" : h < 24 ? `${Math.floor(h)} hour${h < 2 ? "" : "s"} ago` : h < 48 ? "yesterday" : day(iso).replace(/ \d{4}$/, ""); };
const SURE: Record<Event["level"], [string, string]> = {
  high: ["Strong", "Several news outlets report it, it has already happened, and the effect on these industries is well known. It can still turn out differently."],
  medium: ["Medium", "It is reported by more than one outlet, or it is planned but not final. Treat it as likely, not certain."],
  low: ["Weak", "Only one report so far, or the effect is our AI's own reading. Wait for more news before relying on it."],
};
export const Arrow = ({ way }: { way: "up" | "down" }) => <span className={`arrow ${way}`} aria-label={way === "up" ? "Likely to gain" : "Likely to lose"}>{way === "up" ? "▲" : "▼"}</span>;

export function EventCard({ e, open = false }: { e: Ev; open?: boolean }) {
  const [held] = useHoldings(), explain = useExplain();
  const [more, setMore] = useState(open);
  const mine = held.filter((h) => e.hits.some((x) => h.industries?.includes(x.who)));
  return (
    <article className="card" id={e.id}>
      <p className="small">{e.stage === "planned" ? "Planned, not final" : ago(e.latest)}</p>
      <h3><Plain>{e.title}</Plain></h3>
      {mine.length > 0 && <p className="yours">Affects your {mine.map((h) => h.name).slice(0, 3).join(", ")}</p>}
      <ul className="hits">{e.hits.map((h) => (
        <li key={h.who}><Arrow way={h.way} /><div><b>{h.name}</b><span>{h.why}</span></div>
          <span className="moved">{h.moved == null ? "" : Math.abs(h.moved) < 0.5 ? "not moved yet" : <><span className={tone(h.moved)}>{pct(h.moved)}</span> so far</>}</span></li>))}</ul>
      {e.untraded && <p className="fresh">The market has not traded since this news.</p>}
      {more && <>{e.changes && <p className="changes"><b>What would change this:</b> {e.changes}</p>}
        <ul className="links">{e.sources.slice(0, 4).map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.title}</a> <span className="small">{s.source}, {day(s.date)}</span></li>)}</ul></>}
      <div className="foot"><button className="term" onClick={() => explain(`${SURE[e.level][0]} signal`, SURE[e.level][1])}>{SURE[e.level][0]} signal</button><button className="link" aria-expanded={more} onClick={() => setMore(!more)}>{more ? "Less" : `Sources and more`}</button></div>
    </article>
  );
}

const AheadRow = ({ a, go }: { a: Ahead; go: (c: Choice) => void }) => (
  <li><b className="date">{day(a.date).replace(/ \d{4}$/, "")}</b><div>
    {a.symbol ? <button className="link" onClick={() => go({ symbol: a.symbol!, name: a.what.split(":")[0] })}>{a.what}</button> : <Plain>{a.what}</Plain>}
    {a.sides?.map((s) => <p key={s.when} className="small"><b>{s.when}:</b> {s.up.length > 0 && <>helps {s.up.join(", ").toLowerCase().replace("it companies", "IT companies")}</>}{s.up.length > 0 && s.down.length > 0 && "; "}{s.down.length > 0 && <>hurts {s.down.join(", ").toLowerCase().replace("it companies", "IT companies")}</>}.</p>)}
  </div></li>
);

export function RadarView({ go, market, focus }: { go: (c: Choice) => void; market: () => void; focus: string | null }) {
  const got = useGet<R>("/api/radar"), r = got.data;
  const [all, setAll] = useState(false);
  useEffect(() => { if (focus && r) document.getElementById(focus)?.scrollIntoView({ block: "start" }); }, [focus, r]);
  if (got.error) return <><h1>Radar</h1><Failed got={got} /></>;
  const shown = r ? (all || focus ? r.events : r.events.slice(0, 5)) : [];
  const s = r?.score, judged = s ? s.right + s.wrong : 0;
  return (
    <>
      <header className="head"><h1>Radar</h1><p>What is happening, and which shares it may move.</p>{r && <p className="small">Checked {day(r.scannedAt) === day(Date.now()) ? `today at ${time(r.scannedAt)}` : `${day(r.scannedAt)}, ${time(r.scannedAt)}`}</p>}</header>
      {!r ? <p className="wait" role="status">Reading the news</p> : (
        <>
          <button className="today" onClick={market}>What moved the market today?</button>
          {Date.now() - Date.parse(r.scannedAt) > 14 * 3600000 && <p className="warn">This is from an older check. News since then is missing.</p>}
          {shown.length ? shown.map((e) => <EventCard key={e.id} e={e} open={e.id === focus} />) : <p className="card">Nothing big right now. Radar will show it here when something happens.</p>}
          {r.events.length > shown.length && <button className="more" onClick={() => setAll(true)}>Show {r.events.length - shown.length} more</button>}

          <h2>Coming up</h2>
          <ul className="ahead">{r.ahead.map((a) => <AheadRow key={a.date + a.what} a={a} go={go} />)}</ul>

          {r.company.length > 0 && <><h2>Companies in the news</h2><p className="small">Told to the stock exchange today.</p>
            <ul className="hits card">{r.company.slice(0, 5).map((c) => <li key={c.url}>{c.way ? <Arrow way={c.way} /> : <span className="arrow flat" aria-label="Unclear effect">●</span>}<div><button className="link" onClick={() => go({ symbol: c.symbol, name: c.name })}><b>{c.name}</b></button><span>{c.text}</span> <a className="small" href={c.url} target="_blank" rel="noreferrer">Read the filing</a></div></li>)}</ul></>}

          <h2>How often is Radar right?</h2>
          <div className="card">
            {judged > 0 ? <><p className="score"><b>{s!.right}</b> right, <b>{s!.wrong}</b> wrong</p>{s!.flat > 0 && <p className="small">{s!.flat} more did not move clearly either way.</p>}</> : <p>No results yet. The first ones come after five trading days.</p>}
            <p className="small">Each call is checked after five trading days: did that industry do better or worse than the NIFTY 50, as Radar said? Guessing would be right about half the time. {s!.waiting} {s!.waiting === 1 ? "call is" : "calls are"} waiting.</p>
            {s!.recent.length > 0 && <ul className="links">{s!.recent.map((c, i) => <li key={i}><b className={c.result === "right" ? "up" : c.result === "wrong" ? "down" : ""}>{c.result === "right" ? "Right" : c.result === "wrong" ? "Wrong" : "No clear move"}</b> {c.name} {c.way === "up" ? "to gain" : "to lose"}, {day(c.at)}. {c.event}. <span className="small">{pct(c.gap)} against the market.</span></li>)}</ul>}
          </div>
        </>
      )}
    </>
  );
}
