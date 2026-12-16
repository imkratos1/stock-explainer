import { STOCKS, SECTORS, findStock, sectorFromIndustry } from "./stocks.ts";
import { coreName, distance, norm, typoLimit } from "./text.ts";
import type { Stock } from "./types.ts";
import { search, type Hit } from "./yahoo.ts";

export type Choice = { symbol: string; name: string };
export type Route =
  | { type: "stock"; symbol: string; name: string; others: Choice[] }
  | { type: "market" }
  | { type: "question"; symbols: string[]; sectors: string[] }
  | { type: "none" };

const FILLER = /\b(share|shares|stock|stocks|price|prices|nse|bse|ltd|limited|today|please|show|me|about|the|of)\b/g;
const QUESTION = /\?|^(why|what|whats|how|when|which|who|where|is|are|was|did|does|do|can|could|should|will|tell|explain|compare|give|list|kya|kyu|kyun|kyon|kaise|kab|kaun)\b|\b(vs|versus|compare|compared|kyu|kyun|kyon|kya|kaise|better)\b|[ऀ-ॿ]/i;
const STOPWORDS = new Set("why what whats how when which who where is are was were did does do can could should will tell explain compare give list me the a an of in on at to for and or vs versus with from by today yesterday this last week month year now share shares stock stocks price market fall fell falling falls drop dropped down up rise rose rising move moved moving going gain gained crash crashed surge surged jump jumped buy sell hold good bad better between between happen happened happening reason reasons it its be been so much many results result news about india indian please there any has have had not nifty sensex rupee crude oil gold rbi sebi fii dii fed budget sector sectors company companies kya kyu kyun kyon hai ka ki ke aaj gira mean means meaning dividend ratio bonus split ipo mutual fund funds sip inflation interest rate rates tax profit loss quarter my avg average holding holdings worth own owned bought increase increased decrease decreased coming days weeks months go going due something someone anything government govt policy influence global world trade deal war effect impact affect or not still recover future long term short exit book qty quantity rs rupees think advice suggest safe risk risky if who gains gain loses benefit benefits next few aage badhega girega rakhu".split(" "));

const keysOf = (s: Stock) => [s.symbol.replace(/\.NS$/, ""), s.name, ...s.aliases].map(norm);
const INDEX: [string, Stock][] = STOCKS.flatMap((s) => [...new Set(keysOf(s))].map((k): [string, Stock] => [k, s]));

/** Stocks named anywhere in a sentence. Longest names win, so "hdfc life" is not "hdfc". */
export function stocksIn(text: string): Stock[] {
  let t = ` ${norm(text).replace(/\bself reliance\b/g, "")} `;
  const found: { at: number; s: Stock }[] = [];
  for (const [k, s] of [...INDEX].sort((a, b) => b[0].length - a[0].length)) {
    // Tickers that are also everyday words need the person to have typed them in capitals.
    if (["it", "idea", "hero", "titan", "trent", "vi", "lt", "bse", "bel", "hal", "sail", "max", "bob", "apollo", "oil", "acc", "apex", "eih", "inox"].includes(k) && k.length < 5 && !new RegExp(`\\b${k.toUpperCase()}\\b`).test(text)) continue;
    const at = t.indexOf(` ${k} `);
    if (at < 0) continue;
    if (!found.some((f) => f.s === s)) found.push({ at, s });
    t = t.replaceAll(` ${k} `, ` ${"_".repeat(k.length)} `);
  }
  return found.sort((a, b) => a.at - b.at).map((f) => f.s);
}
export function sectorsIn(text: string): string[] {
  const t = ` ${norm(text)} `, u = t.replace(/ shares? /g, " stocks ");
  const hit = Object.entries(SECTORS).filter(([, s]) => s.words.some((w) => t.includes(` ${w} `) || u.includes(` ${w} `))).map(([k]) => k);
  return hit.includes("psubank") ? hit.filter((k) => k !== "bank") : hit;
}

/** Best match in our own list, allowing for typing mistakes. */
export function fuzzy(text: string): { stock: Stock; off: number }[] {
  const q = norm(text).replace(/ /g, "");
  if (q.length < 2) return [];
  const best = new Map<Stock, number>();
  for (const [k, s] of INDEX) {
    const key = k.replace(/ /g, "");
    let off = distance(q, key);
    if (key.startsWith(q) && q.length >= 3) off = Math.min(off, 0.5);
    if (off <= typoLimit(Math.min(q.length, key.length) < 4 ? 0 : q.length)) best.set(s, Math.min(off, best.get(s) ?? 99));
  }
  return [...best].map(([stock, off]) => ({ stock, off })).sort((a, b) => a.off - b.off);
}

const choice = (s: Stock | Hit): Choice => ({ symbol: s.symbol, name: s.name });
const safeSearch = (q: string) => search(q).catch(() => [] as Hit[]);
/** A search engine always returns something; make sure it resembles what was typed. */
export function resembles(q: string, h: Hit): boolean {
  const want = norm(q).split(" ").filter((w) => w.length > 2);
  const have = [...norm(h.name).split(" "), norm(h.symbol.replace(/\.(NS|BO)$/, ""))];
  return want.length > 0 && want.some((w) => have.some((x) => distance(w, x) <= typoLimit(w.length) || (w.length > 3 && x.startsWith(w))));
}

export async function resolve(q: string, context?: string): Promise<Route> {
  const text = q.trim().slice(0, 300);
  const plain = norm(text);
  if (!plain) return { type: "none" };
  const inText = stocksIn(text), sectors = sectorsIn(text);
  const isQuestion = QUESTION.test(text) || plain.split(" ").length > 5;

  if (!inText.length && !sectors.length && /^(what|why|how)?\b.*\b(market|nifty|sensex)\b/.test(plain) && plain.split(" ").length <= 8 && /\b(today|moved?|moving|fall|fell|falling|down|up|rose|rise|rising|happened|happening|doing|now)\b/.test(plain)) return { type: "market" };
  if (/^(market|markets|nifty|nifty 50|sensex|share market|stock market)( today)?$/.test(plain)) return { type: "market" };

  if (!isQuestion) {
    const name = plain.replace(FILLER, " ").replace(/\s+/g, " ").trim() || plain;
    const exact = STOCKS.find((s) => keysOf(s).includes(name)) ?? (findStock(`${text.toUpperCase()}.NS`));
    const near = fuzzy(name);
    if (!exact && sectors.length) return { type: "question", symbols: [], sectors };
    const hits = exact || near[0]?.off < 1 ? [] : (await safeSearch(name)).filter((h) => resembles(name, h));
    const pick = exact ?? (near[0]?.off < 1 ? near[0].stock : null)
      // An exact name in the wider market beats a near-miss in our short list.
      ?? hits.find((h) => norm(h.symbol.replace(/\.(NS|BO)$/, "")) === name || coreName(h.name) === name)
      ?? near[0]?.stock ?? hits[0];
    if (pick) {
      const others = [...near.map((n) => choice(n.stock)), ...hits.map(choice)].filter((c, i, a) => c.symbol !== pick.symbol && a.findIndex((x) => x.symbol === c.symbol) === i).slice(0, 4);
      return { type: "stock", ...choice(pick), others: exact ? [] : others };
    }
    if (plain.split(" ").length <= 2 && !context) return { type: "none" };
  }

  let symbols = inText.map((s) => s.symbol);
  if (!symbols.length && !sectors.length) {
    const left = plain.split(" ").filter((w) => !STOPWORDS.has(w) && w.length > 2 && !/^\d/.test(w));
    if (left.length && left.length <= 3) {
      const near = fuzzy(left.join(" "))[0];
      const hit = near && near.off <= 1 ? near.stock : (await safeSearch(left.join(" "))).find((h) => left.every((w) => resembles(w, h)));
      if (hit) symbols = [hit.symbol];
    }
  }
  // "Why is TCS falling?" is exactly what the stock page answers.
  if (symbols.length === 1 && !sectors.length && symbols[0] !== context && /^(why|what happened|kyu|kyun)\b/.test(plain) && plain.split(" ").length <= 8 && !/\b(last|since|20\d\d|january|february|march|april|may|june|july|august|september|october|november|december)\b/.test(plain)) {
    const s = findStock(symbols[0]);
    return { type: "stock", symbol: symbols[0], name: s?.name ?? symbols[0], others: [] };
  }
  if (!symbols.length && !sectors.length && context) symbols = [context];
  return { type: "question", symbols: symbols.slice(0, 4), sectors: sectors.slice(0, 2) };
}

/** Name and sector for any symbol, in our list or not. */
export async function profile(symbol: string, fallbackName: string): Promise<Stock> {
  const known = findStock(symbol);
  if (known) return known;
  const hit = (await safeSearch(symbol.replace(/\.(NS|BO)$/, ""))).find((h) => h.symbol === symbol);
  const name = (hit?.name ?? fallbackName).replace(/\s+(Limited|Ltd\.?)$/i, "");
  return { symbol, name, aliases: [], sector: sectorFromIndustry(hit?.industry, hit?.sector), nifty50: false };
}
