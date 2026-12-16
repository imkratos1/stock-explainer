import { askJson } from "./ai.ts";
import { added, direction, givesReason, isEvent, moverIn, numbersHold } from "./check.ts";
import { DOES, GUIDE, type Guide } from "./companies.ts";
import { filingsFor, upcoming } from "./filings.ts";
import { INDUSTRIES, industriesOf } from "./industries.ts";
import { bigDays } from "./moves.ts";
import { about, newsBetween, newsOn, newsQuery, type News } from "./news.ts";
import { alike } from "./feed.ts";
import { profile } from "./resolve.ts";
import type { Source } from "./drivers.ts";
import { day, istDay, norm } from "./text.ts";
import type { Bar } from "./types.ts";
import { quarters, search, series } from "./yahoo.ts";

/** The longer story of one share: what the company does, what drove its big moves this year, its profits, and the dates ahead. */
const DAY = 86400000;
const orNull = <T,>(p: Promise<T>) => p.catch(() => null);
export type Past = { from: string; to: string; pct: number; start: number; end: number; text: string; clear: boolean; sources: Source[] };
export type Impact = "High" | "Medium" | "Low";
export type Ahead = { date: string; what: string; why: string; impact: Impact; source: string; url: string; exact: boolean };
export type Quarter = { end: string; profit: number };
export type Story = { symbol: string; name: string; does: string | null; industries: { key: string; name: string }[]; guide: Guide | null; line: [string, number][]; past: Past[]; quarters: Quarter[]; ahead: Ahead[]; ai: boolean; checkedAt: string };

/** The long rises and falls of the year: each turn has to be large enough that a person would notice it. */
export function legs(bars: Bar[], turn = 13): { from: Bar; to: Bar; pct: number }[] {
  if (bars.length < 20) return [];
  const pts: Bar[] = [bars[0]]; let way = 0, far = bars[0];
  for (const b of bars) {
    if (way >= 0 && b.c > far.c || way <= 0 && b.c < far.c) { if (way === 0) { if (Math.abs(b.c / pts[0].c - 1) * 100 >= turn) { way = Math.sign(b.c - pts[0].c); far = b; } continue; } far = b; continue; }
    if (way !== 0 && Math.abs(b.c / far.c - 1) * 100 >= turn) { pts.push(far); way = -way; far = b; }
  }
  if (way !== 0) pts.push(far);
  return pts.slice(1).map((p, i) => ({ from: pts[i], to: p, pct: (p.c / pts[i].c - 1) * 100 })).filter((l) => Math.abs(l.pct) >= turn);
}

const MONTHS: Record<string, string> = { 1: "April to June", 2: "July to September", 3: "October to December", 4: "January to March" };
/** Indian companies count quarters from April. "Q3" means nothing to most people, so the months are written out. */
export const months = (t: string) => t.replace(/\bQ([1-4])\b(?:\s*(?:FY|fiscal)\s*'?\d{2,4})?(\s+(?:results?|profit|PAT|net|revenue|earnings|margins?|sales))?/gi, (_, q, next) => `${MONTHS[q]}${next ? ` quarter${next}` : " quarter"}`).replace(/\bYoY\b/gi, "from a year earlier").replace(/\bPAT\b/g, "profit");

const REAL = /\b(profits?|margins?|revenue|results?|order|orders|stake|fraud|penalt\w*|resign\w*|ceo|demerger|split|bonus|acqui\w*|investment|invests?|plant|capacity|downgrad\w*|upgrad\w*|guidance|costs?|tariffs?|ban|approv\w*|deal|loans?|npa|rbi|sebi|gst|demand|sales|block deal|offer for sale)\b/i;
/** Headlines that best explain a move: ones that give the reason, then real events that fit its direction. */
export function causes(list: News[], pct: number, limit = 2): { picked: News[]; clear: boolean } {
  // "Shares tumble after profit falls on higher costs" went down: the first words say which way.
  const way = (t: string) => direction(moverIn(t)) || direction(t.split(/\b(?:after|as|amid|on|following|despite)\b/i)[0]) || direction(t);
  const fits = list.filter((n) => [0, Math.sign(pct)].includes(way(n.title)));
  const why = fits.filter((n) => givesReason(n.title) && way(n.title) === Math.sign(pct));
  const GOOD = /\b(rises?|up|grows?|jumps?|surges?|wins?|bags?|record|beats?|secures?)\b/i, BAD = /\b(falls?|down|drops?|declines?|misses|slips?|shrinks?|loss|weak|plunges?|penalty|fraud|lower|hit)\b/i;
  const event = fits.filter((n) => !why.includes(n) && isEvent(n.title) && REAL.test(n.title) && (pct < 0 ? BAD.test(n.title) && !/\bwins?\b/i.test(n.title) : GOOD.test(n.title) && !/\bprofit (falls?|drops?|declines?)\b/i.test(n.title)));
  const picked = [...why, ...event].filter((n, i, a) => a.findIndex((x) => alike(x.title, n.title, 0.55)) === i).slice(0, limit);
  return { picked, clear: picked.some((n) => why.includes(n)) };
}

const BUDGET: Omit<Ahead, "impact"> = { date: "2027-02-01T00:00:00Z", what: "Union Budget", why: "The government says how much it will spend and which taxes change.", source: "Usual date; the government confirms it in January", url: "https://www.indiabudget.gov.in/", exact: false };
const BUDGET_HIGH = ["capgoods", "rail", "defence", "renew", "cement", "fertiliser", "fmcg", "auto", "tractors", "jewel", "insurance"], RATE_HIGH = ["bank", "psubank", "nbfc", "goldloan", "realty", "auto"];
/** What each date means for this company, and how much it usually matters. */
export function rateDates(next: { date: string; what: string; source: string; url: string }[], inds: string[], guide: Guide | null, now = Date.now()): Ahead[] {
  const any = (xs: string[]) => inds.some((i) => xs.includes(i));
  const out = next.map((e): Ahead => {
    const base = { date: e.date, what: e.what, source: e.source, url: e.url, exact: true };
    if (/^Last day to publish/.test(e.what)) return { ...base, what: e.what.replace(/^Last day to publish (\w+) quarter results.*/, "$1 quarter results due by this day"), why: `Shows whether profit grew or shrank. ${guide ? `Look at: ${guide.look[0].toLowerCase()}${guide.look.slice(1)}` : ""}`.trim(), impact: "High", exact: false };
    if (/result/i.test(e.what)) return { ...base, why: "The company will report its profit. Prices often jump or drop on this day.", impact: "High" };
    if (/RBI/.test(e.what)) return { ...base, why: any(RATE_HIGH) ? "Higher rates make loans costlier, which hits this industry directly. Lower rates help it." : "Higher rates slow borrowing across the country. Lower rates usually lift the whole market.", impact: any(RATE_HIGH) ? "High" : "Medium" };
    if (/Federal/.test(e.what)) return { ...base, why: any(["it"]) ? "Most of this industry's clients are American. Lower US rates usually mean they spend more." : "Decides whether foreign money comes into Indian shares or leaves.", impact: any(["it"]) ? "High" : "Medium" };
    if (/dividend/i.test(e.what)) return { ...base, why: "Own the share before this day to get the dividend. The price usually drops by about that amount on the day.", impact: "Low" };
    if (/split|bonus/i.test(e.what)) return { ...base, why: "The number of shares and the price change together. Your total value stays the same.", impact: "Medium" };
    return { ...base, why: "The company's board meets. Read the announcement afterwards.", impact: "Medium" };
  });
  if (Date.parse(BUDGET.date) > now - DAY) out.push({ ...BUDGET, impact: any(BUDGET_HIGH) ? "High" : "Medium" });
  if (inds.includes("it") && now < Date.parse("2027-02-10")) out.push({ date: "2027-02-09T00:00:00Z", what: "New US rule on H-1B salaries starts", why: "Indian IT companies must pay staff in the US more, which eats into profit.", impact: "High", source: "US government rule", url: "https://www.federalregister.gov/", exact: true });
  return out.filter((e) => Date.parse(e.date) >= now - DAY).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 7);
}

const source = ({ title, source, url, date }: News): Source => ({ title, source, url, date });
export async function story(symbol: string): Promise<Story> {
  const s = await series(symbol), info = await profile(symbol, s.name), isAbout = about(info), q = newsQuery(info);
  const ticker = symbol.replace(/\.(NS|BO)$/, "");
  const hit = DOES[ticker] ? null : (await orNull(search(ticker)))?.find((h) => h.symbol === symbol);
  const inds = industriesOf(symbol, hit?.industry, hit?.sector), guide = inds[0] ? GUIDE[inds[0]] ?? null : null;
  const year = s.bars.filter((b) => b.t >= s.time - 366 * 86400);
  const turns = legs(year).sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct)).slice(0, 3);
  const days = bigDays(year, 7, 4).filter((d) => Math.abs(d.pct) < 40 && d.date !== istDay(s.time * 1000));
  const bar = (date: string) => { const i = year.findIndex((b) => istDay(b.t * 1000) === date); return { start: year[Math.max(0, i - 1)].c, end: year[i].c }; };
  const iso = (b: Bar) => istDay(b.t * 1000);
  const [filed, profits, ofDays, ofLegs] = await Promise.all([
    filingsFor(symbol), orNull(quarters(symbol)),
    Promise.all(days.map((d) => orNull(newsOn(q, d.date, d.pct, isAbout, 8)))),
    Promise.all(turns.map((l) => orNull(newsBetween(`${q.replace(/ \(share OR.*$/, "")} (profit OR margin OR results OR falls OR rises OR order)`, iso(l.from), iso(l.to), isAbout)))),
  ]);
  const moves: Past[] = [
    ...days.map((d, i): Past => { const c = causes(ofDays[i] ?? [], d.pct); return { from: d.date, to: d.date, pct: d.pct, ...bar(d.date), text: months(c.picked[0]?.title ?? ""), clear: c.clear, sources: c.picked.map(source) }; }),
    ...turns.map((l, i): Past => { const c = causes(ofLegs[i] ?? [], l.pct, 3); return { from: iso(l.from), to: iso(l.to), pct: l.pct, start: l.from.c, end: l.to.c, text: months(c.picked[0]?.title ?? ""), clear: c.clear, sources: c.picked.map(source) }; }),
  ];
  const qs = (profits ?? []).slice(-5);
  // Results that came out during a long fall or rise are part of its story even when no headline says so.
  for (const m of moves) if (m.from !== m.to) for (const x of results(qs)) if (x.known > m.from && x.known <= m.to && x.change != null && Math.sign(x.change) === Math.sign(m.pct) && Math.abs(x.change) >= 8) {
    const t = `Profit for the quarter ended ${day(x.end)} was ${Math.abs(x.change).toFixed(0)}% ${x.change < 0 ? "lower" : "higher"} than a year earlier.`;
    m.text = m.text ? `${m.text.replace(/\.$/, "")}. ${t}` : t;
  }
  const wrote = await simplify(info.name, moves);
  return {
    symbol, name: info.name, does: DOES[ticker] ?? (hit?.industry ? `Works in: ${hit.industry.toLowerCase()}.` : null), industries: inds.map((key) => ({ key, name: INDUSTRIES[key].name })), guide,
    line: [...year.map((b): [string, number] => [iso(b), Math.round(b.c * 100) / 100]).filter(([d]) => d !== istDay(s.time * 1000)), [istDay(s.time * 1000), s.price]],
    past: moves.sort((a, b) => b.to.localeCompare(a.to)), quarters: qs, ahead: rateDates(await upcoming(s.name, filed.list), inds, guide), ai: wrote, checkedAt: new Date().toISOString(),
  };
}
/** Year-on-year change of each quarter we can compare. Results come out up to 45 days after the quarter ends. */
export const results = (qs: Quarter[]) => qs.flatMap((x) => { const old = qs.find((y) => Math.abs(Date.parse(x.end) - Date.parse(y.end) - 365 * DAY) < 10 * DAY); return [{ ...x, known: new Date(Date.parse(x.end) + 40 * DAY).toISOString().slice(0, 10), change: old && old.profit > 0 ? (x.profit / old.profit - 1) * 100 : null }]; });

const EMPTY = new Set("shares share stock stocks price prices rise rises rose jump jumps jumped surge surges soar soars climb climbs gain gains rally rallies zoom zooms fall falls fell drop drops slip slips slump slumps slumped tumble tumbles plunge plunges slide slides down after amid from with this that here what year high today record limited ltd india check details know over into their".split(" "));
/** A rewrite is only worth having if it keeps what the headline says beyond "the shares fell". */
export function keeps(text: string, headline: string, name: string): boolean {
  const own = new Set(norm(name).split(" ")), t = norm(text);
  const facts = [...new Set(norm(months(headline)).split(" "))].filter((w) => w.length > 3 && !EMPTY.has(w) && !own.has(w) && !/^\d/.test(w));
  return facts.length === 0 ? false : facts.filter((w) => t.includes(w.slice(0, 5))).length / facts.length >= 0.5;
}

/** One AI call turns the headlines into plain sentences. Anything it adds of its own is thrown away and the headline stays. */
async function simplify(name: string, moves: Past[]): Promise<boolean> {
  const list = moves.map((m, i) => ({ m, i })).filter(({ m }) => m.sources.length);
  if (!list.length) return true;
  const got = await askJson<{ items: { id: number; text: string }[] }>(
    `Rewrite what the headlines say about ${name} for someone who knows nothing about shares.

${list.map(({ m, i }) => `[${i}] price ${m.pct > 0 ? "rose" : "fell"}. Headlines: ${m.sources.map((s) => months(s.title)).join(" | ")}`).join("\n")}

Rules:
- One plain sentence for each id, saying the REASON behind the move: what happened at the company or in the market. The size of the price move is already on screen, so "the shares fell" alone is useless.
- Use only words and numbers from that id's headlines. Never add a cause, feeling or number that is not there.
- No advice.

Reply with JSON only: {"items":[{"id":0,"text":"..."}]}`, (x): x is { items: { id: number; text: string }[] } => Array.isArray(x?.items));
  for (const it of got?.value.items ?? []) {
    const m = list.find((x) => x.i === Number(it?.id))?.m;
    if (!m || typeof it.text !== "string" || it.text.length > 230 || !/^[A-Z]/.test(it.text.trim()) || it.text.trim().split(/\s+/).length < 6) continue;
    // An amount of money can end up attached to the wrong thing (value lost read as a loss made), so those headlines stay as written.
    if (/₹|\brs\b|\bcr(ore)?\b|\bbillion\b/i.test(it.text)) continue;
    const from = m.sources.map((s) => `${s.title} ${months(s.title)}`).join(" ");
    // It may not name months the headlines did not.
    if ((it.text.match(/\b(April to June|July to September|October to December|January to March)\b/gi) ?? []).some((q) => !from.toLowerCase().includes(q.toLowerCase()))) continue;
    if (!keeps(it.text, m.sources[0].title, name)) continue;
    const extra = added(it.text, `${from} ${name} july august september october november december january february march april may june quarter year earlier compared profit company`);
    if (numbersHold(it.text, from) && extra.length <= 1) { const tail = m.text.match(/(Profit for the quarter ended .*)$/)?.[1]; m.text = months(it.text.trim()) + (tail && !/profit/i.test(it.text) ? ` ${tail}` : ""); }
  }
  return !!got;
}
