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

const MOVED = /\b(fall|fell|falls|drop|drops|slip|slips|slide|slides|sink|sinks|decline|declines|plunge|plunges|tumble|tumbles|crash|crashes|surge|surges|jump|jumps|rise|rises|rose|gain|gains|rally|rallies|soar|soars|climb|climbs|zoom|zooms|up|down|lower|higher|red|green)\b/i;
const CAUSE = /\b(as(?! of\b)|after|amid|following|due to|despite|on (?!(the )?(bourses|nse|bse|dalal|monday|tuesday|wednesday|thursday|friday|january|february|march|april|may|june|july|august|september|october|november|december|\d))|over (?!₹|rs\b|\d))\b/i;
// Headlines that promise a reason without giving it, or only say that shares moved because shares moved.
const TEASER = /\?|^why\b|\bwhat(['’]s| is) driving\b|\bkey (reasons|factors)\b|\breasons (why|behind)\b|\bhere(['’]?s| are| is)\b|\bcheck\b|\bexplained\b/i;
const CIRCULAR = /\bas (the )?(sensex|nifty|indices|markets?)\b[^,;:]*\b(crash|fall|drop|slip|tumble|sink|slide|rise|gain|surge|jump|rally|hit|snap)(e?s)?\b|\blead gains\s*$|\b(as|after)\b(?=[^;:]*$)[^;:]*\b(gains fade|selling grips d-street|drag|early gains|morning gains|decline|selling pressure|(shares|stocks) (slide|fall|drop|gain|rise|decline|rally|trade|surge|jump))\s*$/i;
const DOWN = /\b(fall|fell|falls|falling|drops?|dropped|slips?|slides?|sinks?|declines?|plunges?|tumbles?|crash(es)?|down|lower|loses?|red)\b/i;
const UP = /\b(surges?|jumps?|rises?|rose|rising|gains?|rally|rallies|soars?|climbs?|zooms?|up|higher|green)\b/i;
/** A headline about this stock falling cannot explain a period in which it rose. */
export const direction = (title: string): -1 | 0 | 1 => { const down = DOWN.test(title), up = UP.test(title); return down === up ? 0 : up ? 1 : -1; };
export function contradicts(e: Evidence, moved?: number): boolean {
  if (moved == null || e.kind !== "news" || !/^[NY]/.test(e.id)) return false;
  const way = direction(e.title);
  return way !== 0 && way !== Math.sign(moved);
}
/** Without AI we can still show headlines that themselves give a reason for a price move. */
export const givesReason = (title: string) => MOVED.test(title) && CAUSE.test(title) && !TEASER.test(title) && !CIRCULAR.test(title);

/** Only "what does this mean" questions may be answered without a source. Claims about events never are. */
export const asksMeaning = (q: string) =>
  /\b(what (is|are|does|do)|whats|meaning|means?|explain|how (do|does|is|are)|kya (hota|hai|hain)|matlab)\b|मतलब|क्या (है|होता)/i.test(q) &&
  !/\b(why|today|yesterday|now|latest|current|this (week|month|year)|happen\w*|news|price|fell|fall|falling|rose|rise|rising|moved|moving|kyu|kyun|aaj)\b|आज|क्यों/i.test(q);

/** "Vodafone Idea jumps after SBI sanctions loan" is not a reason for SBI's move: the company must come before the cause. */
export function moverIn(title: string): string {
  const m = title.match(CAUSE);
  return m ? title.slice(0, m.index) : title;
}
