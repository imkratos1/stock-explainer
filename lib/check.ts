import type { Evidence, Label, Period, Reason } from "./types.ts";

/**
 * Everything the AI writes passes through here. A line is dropped if it cites
 * nothing we fetched, contains a number we did not give it, offers advice, or
 * explains a move with something that happened outside that period.
 */
const ADVICE = /\b(you should|should (buy|sell|hold|invest)|(good|right|best) time to (buy|sell)|we recommend|target price|price target|buy now|sell now|will (surely|definitely)|guaranteed)\b/i;
const ascii = (s: string) => s.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966));
const nums = (s: string) => (ascii(s).match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((x) => x.replace(/,/g, "").replace(/\.$/, ""));

export function numbersHold(text: string, given: string): boolean {
  const known = nums(given).map(Number);
  return nums(text).every((n) => {
    const places = n.split(".")[1]?.length ?? 0;
    // Allow 2.3 where we supplied 2.31, but never a figure we did not supply.
    return known.some((k) => k === Number(n) || (places > 0 && Number(k.toFixed(places)) === Number(n)));
  });
}

const BECAUSE = /\b(because|due to|after|helped|hurt|led|caused|as a result|since|likely|may|might|could)\b/i;
export type Draft = { text?: unknown; sources?: unknown; period?: unknown; stated?: unknown };
export function labelOf(sources: Evidence[], stated: boolean): Label {
  if (sources.some((s) => s.kind === "filing")) return "CONFIRMED";
  if (stated && sources.some((s) => s.kind === "news")) return "REPORTED";
  return "LIKELY";
}

export function vet(drafts: unknown, evidence: Evidence[], given: string, opts: { windows?: Record<Period, [number, number]>; moved?: Partial<Record<Period, number>>; allowGeneral?: boolean } = {}): Reason[] {
  if (!Array.isArray(drafts)) return [];
  const byId = new Map(evidence.map((e) => [e.id, e]));
  return (drafts as Draft[]).flatMap((d): Reason[] => {
    const text = typeof d?.text === "string" ? d.text.replace(/\s*\[[A-Z]\d+(,\s*[A-Z]\d+)*\]/g, "").trim() : "";
    if (!text || text.length > 420 || ADVICE.test(text) || !numbersHold(text, given)) return [];
    const period = (["day", "week", "month", "year"] as Period[]).find((p) => p === d.period);
    const cited = [...new Set(Array.isArray(d.sources) ? d.sources : [])];
    let sources = cited.flatMap((id) => byId.get(String(id)) ?? []);
    if (opts.windows) {
      if (!period) return [];
      const [from, to] = opts.windows[period];
      // Crude, rupee and yield figures cover the latest session only.
      sources = sources.filter((s) => s.kind === "data" ? period === "day" : !contradicts(s, opts.moved?.[period]) && (Date.parse(s.date) >= from && Date.parse(s.date) <= (s.kind === "filing" ? to : Infinity)));
    }
    if (!sources.length) return opts.allowGeneral && !cited.length && !nums(text).length ? [{ text, label: "GENERAL", sources: [] }] : [];
    const plainFigures = !opts.windows && sources.every((s) => s.kind === "data") && !BECAUSE.test(text);
    return [{ period, text, label: plainFigures ? "DATA" : labelOf(sources, d.stated === true), sources }];
  });
}

const MOVED = /\b(dips?|fall|fell|falls|drop|drops|slip|slips|slide|slides|sink|sinks|decline|declines|plunge|plunges|tumble|tumbles|crash|crashes|surge|surges|jump|jumps|rise|rises|rose|gain|gains|rally|rallies|soar|soars|climb|climbs|zoom|zooms|up|down|lower|higher|red|green|(upper|lower) circuit)\b/i;
// "To set up a plant" and "up to 4%" say nothing about which way a price went.
const still = (t: string) => t.replace(/\b(set|sets|setting|ramp|ramps|scale|scales|step|steps|team|teams|tie|ties|pick|picks|take|takes|sign|signs|start|open|back)[- ]?ups?\b|\bup to\b/gi, "_");
const CAUSE = /\b(as(?! of\b)|after|amid|following|due to|despite|on (?!(the )?(bourses|nse|bse|dalal|monday|tuesday|wednesday|thursday|friday|january|february|march|april|may|june|july|august|september|october|november|december|\d))|over (?!₹|rs\b|\d))\b/i;
// Headlines that promise a reason without giving it, or only say that shares moved because shares moved.
const TEASER = /\?|^why\b|\bwhat(['’]s| is) driving\b|\bkey (reasons|factors)\b|\breasons (why|behind)\b|\bhere(['’]?s| are| is)\b|\bcheck\b|\bexplained\b/i;
const CIRCULAR = /\bas (the )?(sensex|nifty|indices|markets?)\b[^,;:]*\b(crash|fall|drop|slip|tumble|sink|slide|rise|gain|surge|jump|rally|hit|snap)(e?s)?\b|\blead gains\s*$|\b(as|after)\b(?=[^;:]*$)[^;:]*\b(gains fade|selling grips d-street|drag|early gains|morning gains|decline|selling pressure|(shares|stocks) (slide|fall|drop|gain|rise|decline|rally|trade|surge|jump))\s*$/i;
const DOWN = /\b(fall|fell|falls|falling|drops?|dropped|slips?|slides?|sinks?|declines?|plunges?|tumbles?|crash(es)?|down|lower(?! circuit)|lower circuit|loses?|red)\b/i;
const UP = /\b(surges?|jumps?|rises?|rose|rising|gains?|rally|rallies|soars?|climbs?|zooms?|up|upper circuit|higher|green)\b/i;
// "Nifty tumbles as IT stocks drag", "falls after hitting a low": what fell, not why.
const WHAT_NOT_WHY = /\b(as|after)\b[^;|]*\b(drags?|leads?|weighs?)\b|\bas (the )?(nifty|sensex)\b[^;|]*\bslumps?\b|\bafter hitting\b|\bas\b[^;|]*\b(stocks|shares|banks) (bleed|crash|decline|slump|tumble)s?\b/i;
/** A headline about this stock falling cannot explain a period in which it rose. */
export const direction = (title: string): -1 | 0 | 1 => { const t = still(title), down = DOWN.test(t), up = UP.test(t); return down === up ? 0 : up ? 1 : -1; };
export function contradicts(e: Evidence, moved?: number): boolean {
  if (moved == null || e.kind !== "news" || !/^[NY]/.test(e.id)) return false;
  const way = direction(e.title);
  return way !== 0 && way !== Math.sign(moved);
}
// "Drought sink PSU banks", "export duty spooks investors": the verb itself says what did it.
const PUSHED = /\b(?:[Ss]inks?|[Ll]ifts?|[Bb]oosts?|[Hh]urts?|[Dd]ents?|[Ss]pooks?|[Cc]heers?|[Ww]eighs? [Oo]n|[Dd]rags? [Dd]own)\s+(?!(?:As|After|Amid|On|Over|By|To|In|For|From|Below|Above|Up|Down|Nearly|Around|Most|Again|Today|Further)\b)(?:[A-Z][\w&]*|investors?|markets?|shares?|stocks?|sentiment|banks?)\b/;
/** True only if the headline itself gives a reason for a price move. Nothing is shown as a reason without one. */
export const givesReason = (title: string) => ((MOVED.test(title) && CAUSE.test(title)) || PUSHED.test(title)) && !TEASER.test(title) && !CIRCULAR.test(title) && clauses(title).some((c) => !WHAT_NOT_WHY.test(c) && causal(c));
const causal = (t: string) => (MOVED.test(t) && CAUSE.test(t)) || PUSHED.test(t);
const clauses = (t: string) => [t, ...t.split(/\s*[|;]\s*/)].filter((c, i) => i > 0 || !/[|;]/.test(t));
/** The parts of a headline that carry a reason. */
export const reasonParts = (title: string) => clauses(title).filter((c) => !WHAT_NOT_WHY.test(c) && causal(c));

/** Only "what does this mean" questions may be answered without a source. Claims about events never are. */
export const asksMeaning = (q: string) =>
  /\b(what (is|are|does|do)|whats|meaning|means?|explain|how (do|does|is|are)|kya (hota|hai|hain)|matlab)\b|मतलब|क्या (है|होता)/i.test(q) &&
  !/\b(why|today|yesterday|now|latest|current|this (week|month|year)|happen\w*|news|price|fell|fall|falling|rose|rise|rising|moved|moving|kyu|kyun|aaj)\b|आज|क्यों/i.test(q);

/** "Vodafone Idea jumps after SBI sanctions loan" is not a reason for SBI's move: the company must come before the cause. */
export function moverIn(title: string): string {
  const m = title.match(CAUSE);
  return m ? title.slice(0, m.index) : title;
}

// Words that describe a move or join a sentence. They add no claim of their own. "Strong", "welcomed" and the like are left out on purpose.
const PLAIN = new Set(`about after all along also amid among and any are around because been before being between bank banks both broad but can cause caused causing close closed closes closing company companies could crore day days decline declined declines did down dragged dragging drop dropped drops due during early end ended ends fall fallen falling falls fell following for from gain gained gains had has have help helped helping her higher hit hurt hurting including index india indian indices into investor investors its itself lakh last later latest led less like linked lose losing lost lower made make making many market markets month more morning most move moved moves moving near news not off one only open opened opening other others out over overall part percent points price prices pulled pulling push pushed pushing recent report reported reports rise risen rises rising rose rupee rupees said same saw says sector sectors session share shareholders shares she since slid slide slip slipped some stock stocks such than that the their them then there these they this those through time today together too trade traded traders trading under until value was week weeks went were when where which while who whole will with worries would year years`.split(" "));
const SAME: Record<string, string> = { govt: "government", fpis: "foreign", fiis: "foreign", fpi: "foreign", fii: "foreign", us: "america", american: "america", psu: "government", q1: "quarter", q2: "quarter", q3: "quarter", q4: "quarter" };
const stem = (w: string) => w.slice(0, w.length >= 8 ? 6 : w.length >= 6 ? 5 : 4);
const wordsOf = (s: string) => s.toLowerCase().replace(/[’']s\b/g, "").split(/[^a-z0-9&]+/).filter((w) => w && !/^\d/.test(w));
const stems = (s: string) => new Set(wordsOf(s).flatMap((w) => [w, ...(SAME[w] ? [SAME[w]] : [])]).map(stem));
const shares = (have: Set<string>, w: string) => have.has(stem(w)) || [...have].some((h) => h.length >= 4 && (w.startsWith(h) || (w.length >= 4 && h.startsWith(w))));

/** Words in a sentence that its sources (or the names we supplied) do not contain. */
export const added = (text: string, from: string): string[] => { const have = stems(from); return wordsOf(text).filter((w) => w.length > 2 && !PLAIN.has(w) && !shares(have, w)); };

export type Case = {
  /** Which headlines may explain this move at all. */ fits?: (e: Evidence) => boolean;
  /** Percentage moved, to match direction. */ moved?: number | null;
  /** Start of trading on the day being explained: earlier headlines are about an earlier day's price. */ opened?: number;
  /** Company and sector names that may appear in the sentence. */ names?: string;
};
const ENDED = /\b(ends?|ended|close[sd]?|closing|settles?|settled)\b/i;
/** Can this headline stand as the reason for this move? */
export function explains(e: Evidence, c: Case): boolean {
  if (e.kind !== "news" || !givesReason(e.title) || (c.fits && !c.fits(e))) return false;
  const way = direction(e.title);
  if (c.moved != null && way !== 0 && way !== Math.sign(c.moved)) return false;
  if (c.opened == null) return true;
  // "Markets end lower", printed at 10 in the morning, is about the day before.
  return Date.parse(e.date) >= c.opened + (ENDED.test(e.title) ? 6.1 : 0) * 3600000;
}
/**
 * The last word on every "why". A reason stays only if a headline it cites gives that reason itself.
 * If the AI's sentence says anything the headline does not, the headline is shown in its place.
 */
export function proven(r: Reason, c: Case): Reason | null {
  const good = r.sources.filter((e) => explains(e, c));
  if (!good.length) return null;
  const names = c.names ?? "";
  const about = good.filter((e) => wordsOf(r.text).some((w) => w.length > 2 && !PLAIN.has(w) && !shares(stems(names), w) && shares(stems(e.title), w)));
  const way = c.moved != null ? direction(r.text) : 0;
  const ok = about.length > 0 && (way === 0 || way === Math.sign(c.moved!)) && added(r.text, `${about.map((e) => e.title).join(" ")} ${names}`).length === 0;
  return ok ? { ...r, sources: about } : { ...r, text: good[0].title, sources: [good[0]] };
}
/** The same reason, or the same headline, is shown once. */
export function once(list: Reason[]): Reason[] {
  const seen = new Set<string>();
  return list.filter((r) => { const k = [r.text, ...r.sources.map((s) => s.title)]; if (k.some((x) => seen.has(x))) return false; k.forEach((x) => seen.add(x)); return true; });
}
/** "Should I buy?" gets facts and a plain statement that this site does not advise. */
export const asksAdvice = (q: string) => /\bshould (i|we)\b|\b(buy|sell|hold) or\b|\b(good|right|best|safe) (time )?to (buy|sell|invest|hold)\b|\b(kh?areed|kh?arid|bech)\w*\b|\bl(ena|ene|e lu|u)\b.*\b(chahiye|kya)\b|खरीद|बेच/i.test(q);
export const asksWhy = (q: string) => /\b(why|reason|kyu|kyun|kyon|what (happened|caused|made|moved))\b|क्यों|क्यूं/i.test(q);

/** A headline about an event, not just about the share price going up or down. */
export const isEvent = (title: string) => !MOVED.test(still(title)) && !TEASER.test(title) && title.split(" ").length >= 5 && !/^compare\b|\b(market (size|share|report|outlook|crash)|forecasts?|cagr|analysts? meet\w*|investor meet\w*|among (major|top) (drags|gainers|losers)|share price|stock price|shares? (today|live)|52-week|technical|stocks to|q[1-4] results (today|date|preview)|live updates?|estimates?)\b/i.test(title);
export const asksAhead = (q: string) => /\b(will|could|may|happen next|going to|hold|holding|worth|future|coming (days?|weeks?|months?)|next (week|month|year|few)|recover|long[- ]term|short[- ]term|outlook|prospects?|exit|book (my )?profit|average (up|down)|invest|buy|sell|aage|badhega|girega|rakhu|rakhna)\b|\bshould (i|we)\b|आगे|रख/i.test(q);
