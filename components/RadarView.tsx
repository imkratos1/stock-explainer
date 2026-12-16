"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Event, Feed, Hit, Quote } from "@/lib/feed.ts";
import { INDUSTRIES } from "@/lib/industries.ts";
import type { Choice } from "@/lib/resolve.ts";
import { stamp } from "@/lib/text.ts";
import { Arrow, Failed, Loading, Pct, Watch, ago, tone } from "./bits";
import { read, useHoldings, useWatch, write } from "./holdings";

const STAGE: Record<Event["stage"], [string, string]> = { talk: ["Only being discussed", "talk"], agreed: ["Agreed, not final yet", "agreed"], done: ["Announced", "done"], live: ["Happening now", "live"] };
const SIZE = { up: { strong: "Big help", mild: "Some help" }, down: { strong: "Big hit", mild: "Some harm" } };

/** The feed, asked for again whenever the app comes back to the screen. The last one is shown while a new one loads. */
export function useFeed() {
  const [feed, set] = useState<Feed | null>(null), [busy, setBusy] = useState(true), [error, setError] = useState(""), [seen, setSeen] = useState<string[] | null>(null);
  const at = useRef(0), on = useRef(false);
  const load = useCallback(async () => {
    if (on.current) return;
    on.current = true; setBusy(true);
    try {
      const r = await fetch("/api/radar", { cache: "no-store" }), j = await r.json();
      if (!r.ok) throw new Error(j.error);
      set((old) => { if (old) setSeen(marks(old)); return j; }); setError(""); at.current = Date.now(); write("last-feed", j);
    } catch (e) { setError(e instanceof TypeError ? "You seem to be offline. This is the last news we had." : (e as Error).message); }
    finally { on.current = false; setBusy(false); }
  }, []);
  useEffect(() => {
    const old = read<Feed | null>("last-feed", null);
    if (old?.events && old.quotes && Date.now() - Date.parse(old.checkedAt) < 7 * 86400000) { set(old); setSeen(marks(old)); }
    else fetch("/api/radar?last").then((r) => (r.ok ? r.json() : null)).then((j: Feed | null) => { if (j?.events) set((now) => now ?? j); }, () => {});
    load();
    const back = () => { if (document.visibilityState === "visible" && Date.now() - at.current > 45_000) load(); };
    const t = setInterval(back, 120_000);
    document.addEventListener("visibilitychange", back);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", back); };
  }, [load]);
  return { feed, busy, error, load, fresh: (id: string) => !!seen && !seen.includes(id) };
}
const marks = (f: Feed) => [...f.events.map((e) => e.id), ...f.company.map((c) => c.url), ...f.more.map((m) => m.title)];
export type FeedState = ReturnType<typeof useFeed>;

export function Checked({ busy, at, load, say }: { busy: boolean; at?: string; load: () => void; say?: string }) {
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 30_000); return () => clearInterval(t); }, []);
  return <div className="checked"><span role="status">{busy ? "Checking for new news" : at ? `Checked ${ago(at)}${say ? `, ${say}` : ""}` : ""}</span><button className="refresh" onClick={load} disabled={busy}><svg className={busy ? "spin" : ""} viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M16.5 10a6.5 6.5 0 1 1-2-4.7M16.8 2.6v3.6h-3.6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>Refresh</button></div>;
}

export function RadarView({ state, go, market }: { state: FeedState; go: (c: Choice) => void; market: () => void }) {
  const { feed: f, busy, error, load, fresh } = state, [all, setAll] = useState(false), [big, setBig] = useState(false), [co, setCo] = useState(false);
  return (
    <>
      <Checked busy={busy} at={f?.checkedAt} load={load} say={f ? `${f.publishers} publishers` : undefined} />
      {error && (f ? <p className="warn">{error}</p> : <Failed got={{ error, retry: load }} />)}
      {!f && busy && <Loading rows={4} say="Reading today's news" />}
      {f && <>
        {f.market.length > 0 && <button className="market" onClick={market}>{f.market.map((m) => <span key={m.name}>{m.name} <b><Pct n={m.pct} short /></b></span>)}<em>See why</em></button>}
        <h2>Big news and who it affects</h2>
        {f.events.length ? f.events.slice(0, big ? 14 : 8).map((e, i) => <EventCard key={e.id} e={e} quotes={f.quotes} go={go} isNew={fresh(e.id)} start={i === 0} />) : <p className="none">No big news reported by more than one publisher right now.</p>}
        {f.events.length > 8 && !big && <button className="more" onClick={() => setBig(true)}>Show {f.events.length - 8} more big stories</button>}
        {f.company.length > 0 && <><h2>Company news</h2><ul className="list">{f.company.slice(0, co ? 20 : 6).map((c) => <li key={c.url}>
          <div className="line"><button className="name" onClick={() => go(c)}>{c.name}</button><Pct n={f.quotes[c.symbol]?.day} short /><Watch c={c} /></div>
          <a className="news" href={c.url} target="_blank" rel="noreferrer">{c.title}</a><p className="meta">{fresh(c.url) && <b className="new">New</b>}{c.source}, {ago(c.date)}</p></li>)}</ul>{f.company.length > 6 && <button className="more" onClick={() => setCo(!co)}>{co ? "Show less" : `Show ${Math.min(20, f.company.length) - 6} more`}</button>}</>}
        {f.more.length > 0 && <><h2>Also happening</h2><ul className="list">{f.more.slice(0, all ? 24 : 8).map((m) => <li key={m.url}><a className="news" href={m.url} target="_blank" rel="noreferrer">{m.title}</a><p className="meta">{fresh(m.title) && <b className="new">New</b>}{m.source}, {ago(m.date)}</p></li>)}</ul>{f.more.length > 8 && <button className="more" onClick={() => setAll(!all)}>{all ? "Show less" : `Show ${f.more.length - 8} more`}</button>}</>}
        <p className="foot-note">{f.asOf ? `Prices as of ${stamp(f.asOf)}, up to 15 minutes late. ` : "Prices did not load this time. "}Who gains and who loses comes from fixed rules about how each kind of news usually affects an industry. It does not promise what a share will do, and it is not advice to buy or sell.</p>
      </>}
    </>
  );
}

/** Has the price already reacted? */
export function late(e: Event): string | null {
  const known = e.hits.filter((h) => h.moved != null);
  if (!known.length) return "Shares have not traded since this news came out.";
  const gone = known.filter((h) => Math.sign(h.moved!) === (h.way === "up" ? 1 : -1) && Math.abs(h.moved!) >= 2).sort((a, b) => Math.abs(b.moved!) - Math.abs(a.moved!));
  if (gone.length) return `Already moved: ${gone.slice(0, 2).map((h) => `${h.name.toLowerCase().replace(/^it /, "IT ")} ${h.moved! > 0 ? "up" : "down"} ${Math.abs(h.moved!).toFixed(1)}%`).join(", ")} since this news. Part of the effect may be over.`;
  const against = known.filter((h) => h.strength === "strong" && Math.sign(h.moved!) !== (h.way === "up" ? 1 : -1) && Math.abs(h.moved!) >= 2)[0];
  if (against) return `${against.name} have gone the other way so far: ${against.moved! > 0 ? "up" : "down"} ${Math.abs(against.moved!).toFixed(1)}% since this news.`;
  return "These shares have hardly moved since this news.";
}

export function EventCard({ e, quotes = {}, go, isNew, start }: { e: Event; quotes?: Record<string, Quote>; go?: (c: Choice) => void; isNew?: boolean; start?: boolean }) {
  const [open, setOpen] = useState<string | null>(start ? e.hits[0]?.who ?? null : null), [src, setSrc] = useState(false);
  const [held] = useHoldings(), { list: watched } = useWatch();
  const [say, cls] = STAGE[e.stage], mine = held.filter((h) => e.hits.some((x) => INDUSTRIES[x.who].stocks.includes(h.symbol.replace(/\.(NS|BO)$/, "")) || h.industries?.includes(x.who)));
  const eyed = watched.filter((h) => !mine.some((m) => m.symbol === h.symbol) && e.hits.some((x) => INDUSTRIES[x.who].stocks.includes(h.symbol.replace(/\.(NS|BO)$/, ""))));
  const main = e.sources.find((s) => s.url === e.article) ?? e.sources[0];
  return (
    <article className="card event" id={e.id}>
      <p className="meta"><span className={`stage ${cls}`}>{say}</span>{isNew && <b className="new">New</b>}{ago(e.latest)}</p>
      <h3>{e.kind}</h3>
      <p className="head-line">{e.title}</p>
      {e.why && <p className="gist">{e.why}</p>}
      {mine.length > 0 && <p className="yours">Affects your shares: {mine.map((m) => m.name).join(", ")}</p>}
      {!mine.length && eyed.length > 0 && <p className="yours">On your watchlist: {eyed.slice(0, 3).map((m) => m.name).join(", ")}</p>}
      <div className="hits">{e.hits.map((h) => <Industry key={h.who} h={h} quotes={quotes} go={go} open={open === h.who} toggle={() => setOpen(open === h.who ? null : h.who)} />)}</div>
      <p className="late">{late(e)}</p>
      <div className="ends"><a href={main.url} target="_blank" rel="noreferrer">Read at {main.source}</a>{e.sources.length > 1 && <button className="link" aria-expanded={src} onClick={() => setSrc(!src)}>{src ? "Hide sources" : `All ${e.sources.length} sources`}</button>}</div>
      {src && <ul className="sources">{e.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.title}</a><span>{s.source}, {ago(s.date)}</span></li>)}</ul>}
      {src && e.changes && <p className="small"><b>What could change this:</b> {e.changes}</p>}
    </article>
  );
}
function Industry({ h, quotes, go, open, toggle }: { h: Hit; quotes: Record<string, Quote>; go?: (c: Choice) => void; open: boolean; toggle: () => void }) {
  const rows = INDUSTRIES[h.who].stocks.map((s) => ({ symbol: `${s}.NS`, q: quotes[`${s}.NS`] })).filter((r) => r.q);
  return (
    <div className="industry" data-open={open}>
      <button className="bar" aria-expanded={open} onClick={toggle}><Arrow way={h.way} /><span>{h.name}</span><em className={h.way}>{SIZE[h.way][h.strength]}</em><svg className="chev" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="m5 7.5 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
      {open && <div className="inside">
        <p>{h.why}{h.moved != null && <> Since this news: <b className={tone(h.moved)}>{h.moved > 0 ? "up" : "down"} {Math.abs(h.moved).toFixed(1)}%</b>.</>}</p>
        {rows.length > 0 && <table className="shares"><thead><tr><th scope="col">Share</th><th scope="col">Today</th><th scope="col">Week</th><th><span className="sr">Watchlist</span></th></tr></thead><tbody>{rows.map(({ symbol, q }) => <tr key={symbol}><th scope="row">{go ? <button className="name" onClick={() => go({ symbol, name: q.name })}>{q.name}</button> : q.name}</th><td><Pct n={q.day} short /></td><td><Pct n={q.week} short /></td><td><Watch c={{ symbol, name: q.name }} /></td></tr>)}</tbody></table>}
      </div>}
    </div>
  );
}
