import { DRIVERS, PARTNERS, shows, type Effect, type Side, type Source, type Way } from "./drivers.ts";
import { givesReason, isEvent } from "./check.ts";
import { todaysFilings } from "./filings.ts";
import { INDUSTRIES, tracked } from "./industries.ts";
import { about, news, usable, type News } from "./news.ts";
import { stocksIn } from "./resolve.ts";
import { findStock } from "./stocks.ts";
import { norm } from "./text.ts";
import type { Filing } from "./types.ts";
import { sparks, type Spark } from "./yahoo.ts";
import { get } from "./http.ts";

/**
 * The live feed. Every time it is asked for, it reads many publishers again, puts reports of the same
 * event together, and works out from the rulebook which industries gain or lose. No AI is needed.
 */
const DAY = 86400000;
export type Stage = "talk" | "agreed" | "done" | "live";
export type Strength = "strong" | "mild";
export type Hit = Effect & { name: string; strength: Strength; /** Percent moved since just before the news. */ moved: number | null };
export type Event = { id: string; key: string; way: Way; kind: string; title: string; why: string; stage: Stage; level: "high" | "medium" | "low"; hits: Hit[]; changes: string; sources: Source[]; article: string; outlets: number; first: string; latest: string };
export type CompanyNews = { symbol: string; name: string; title: string; source: string; url: string; date: string; filing?: boolean };
export type MoreNews = Source;
export type Quote = { name: string; price: number; day: number | null; week: number | null };
export type Feed = { checkedAt: string; events: Event[]; company: CompanyNews[]; more: MoreNews[]; quotes: Record<string, Quote>; market: { name: string; pct: number; price: number }[]; asOf: string | null; publishers: number; read: number };

const TOPICS = [
  "Nifty Sensex (after OR amid OR as)", "stocks fall India (amid OR worries OR fears)", "shares jump after India company", "shares fall after India company", "wins order crore shares",
  "India US trade deal", "India EU trade deal", "India UK OR Canada trade deal", "US tariff Indian exports", "crude oil prices", "Iran Israel war oil", "India drought OR monsoon OR El Nino", "farm loan waiver banks",
  "cyclone OR flood OR earthquake India damage", "RBI repo rate", "RBI new rules banks NBFC", "Federal Reserve interest rates", "rupee dollar today", "GST rate cut OR hike", "cabinet approves crore", "Union Budget 2027", "India defence order crore",
  "gold price India", "steel import duty India", "anti-dumping duty India", "India data centre crore", "H-1B Indian IT", "India solar tender OR scheme", "India sugar ethanol", "USFDA Indian drugmaker", "telecom tariff hike India",
  "India inflation", "India electronics chip prices", "India auto sales", "India real estate housing sales", "Indian Railways order crore", "India cement prices", "SEBI new rules",
];
const NOISE = /\b(horoscope|wallpaper|recipe|cricket|ipl|bcci|spinner|movie|film|actor|bollywood|exam|syllabus|recruitment|quiz|podcast|photos?|current affairs|lottery|marriage|temple|pay commission|fd rates?|fixed deposit|share price (today|live)|live (nse|share)|stock price|gold (and silver )?(rate|price)s? (today|in|prediction)|(gold|silver) rate|price forecast|price prediction|top (gainers|losers)|top traded|gift nifty|closing bell|market wrap|grey market|gmp|check (latest|revised|city|22k)|razr|iphone|galaxy|smartphones?|xiaomi|iqoo|explained in|ssc|upsc)\b/i;
// Another country's story: the same words, but not about India.
const ELSEWHERE = /\b(pakistan\w*|sri lanka\w*|bangladesh\w*|nepal\w*|syria\w*|interbank|bank of england|vietnam\w*|indonesia'?s|nigeria\w*|dangote|uk (inflation|government)|australia'?s|ghana|kenya|philippines?|malaysia'?s)\b/i;
const ELSEWHERE_SOURCE = /pakistan|urdu|business recorder|dawn|hiru|abb takk|investify|dhaka|somoy|sana\b|سانا|vietnam|nepal|lanka|iran international/i;
const WEAK_SOURCE = /multibagg|scanx|kalkine|udaipur kiran|whalesbook|univest|livechennai|dailyhunt|trade brains|cmb news|biggo|literature|ascendants|crypto|openpress|flickonclick|unlisted|simply ?wall|stocktwits|marketsmojo|times bull|\bsahi\b/i;
// Reading these often needs a subscription, so another publisher is linked first where there is one.
const PAYWALL = /business standard|livemint|mint\b|wsj|wall street journal|bloomberg|reuters|financial times|the hindu|businessline|barron|economist|the ken|indian express|fortune\b(?! india)|nikkei|marketscreener/i;
const TRUSTED = /economic times|\bet\b|moneycontrol|ndtv|cnbc|times of india|india today|business today|livemint|business standard|reuters|bloomberg|the hindu|businessline|ani news|pti|press information bureau|zee business|financial express|hindustan times|indian express|fortune india|upstox|rediff|tribune|news18|the week|firstpost|theprint|the wire|bbc|al jazeera|outlook|reserve bank|sebi|federal reserve|knn india|communications today|bigmint|chinimandi|news on air|et (retail|auto|government|bfsi|realty)/i;
const OPINION = /\b(kharge|rahul gandhi|ramesh|vijayan|congress|opposition|slams?|betray\w*|says?|opinion|editorial|explained|explainer|decoding|details emerge|key beneficiaries|picks?|live updates?|who will benefit|giving (up|away)|risks?|experts?|why|in focus|what is in|report)\b|\?|^(how|what)\b/i;
const ACT = /\b(signs?|to sign|strikes?|impos\w*|approv\w*|clears?|raises?|hikes?|cuts?|increased|launch\w*|tumbles?|falls?|drops?|jumps?|hits?|wins?|secures?|opens?)\b/i, CORE = /\b(signs?|to sign|strikes?|agree\w*|impos\w*|approv\w*|takes? effect|increased|raises?|hikes?|cuts?)\b/i;

export const clean = (t: string) => { const [head, ...rest] = t.split(/\s+\|\s+/); return (rest.length && head.length >= 35 ? head : t).replace(/\s+/g, " ").trim(); };
export const relevant = (n: News) => !NOISE.test(n.title) && !ELSEWHERE.test(n.title) && !ELSEWHERE_SOURCE.test(n.source) && usable(n);
export function alike(a: string, b: string, limit = 0.7): boolean {
  const x = new Set(norm(a).split(" ").filter((w) => w.length > 3)), y = norm(b).split(" ").filter((w) => w.length > 3);
  return y.length > 0 && y.filter((w) => x.has(w)).length / Math.min(x.size || 1, y.length) > limit;
}

/** What one headline is about, if the rulebook knows it. */
export type Read = { id: string; key: string; way: Way; side: Omit<Side, "when"> };
const DEAL = /\b(trade (deal|pact|agreement|talks|treaty)|fta|cepa|free[- ]trade|interim deal)\b/i, INDIA = /\b(india|indian|indias|modi|goyal|new delhi)\b/i;
const NEW_TAX = /\b(face|faces|new|impos\w*|hikes?|raises?|threat\w*|slaps?|additional|higher)\b.*\btariffs?\b|\btariffs?\b.*\b(threat\w*|impos\w*|hikes?|raised)\b/i;
// Which industry a headline names outright.
const NAMED: [string, RegExp][] = [["autoparts", /auto (parts?|components?)/i], ["textile", /textiles?|garments?|apparel|clothing/i], ["seafood", /shrimp|seafood|aqua/i], ["jewel", /jewell?ery|gems?|diamonds?/i], ["pharma", /pharma\w*|drugs?|medicines?/i], ["metal", /steel|aluminium|metals?/i], ["chem", /chemicals?/i], ["renew", /solar/i], ["electronics", /electronics|smartphones?/i]];
export function readTitle(title: string): Read | null {
  const of = (key: string, way: Way): Read => ({ id: key, key, way, side: DRIVERS[key][way] });
  if (/\btariffs?\b/i.test(title) && !/telecom|recharge|mobile/i.test(title) && INDIA.test(title) && NEW_TAX.test(title) && !/\b(lower|cuts?|despite|deal|pact|relief|zero)\b/i.test(title)) {
    const who = NAMED.filter(([, re]) => re.test(title)).map(([k]) => k);
    const side = DRIVERS.tariff.up;
    return { id: `tariff-new${who.length ? `-${who[0]}` : ""}`, key: "tariff", way: "up", side: who.length ? { ...side, name: `New US tax on ${INDUSTRIES[who[0]].name.toLowerCase().replace(" makers", "")}`, effects: who.map((w) => ({ who: w, way: "down" as Way, why: "Their goods cost more for American buyers.", strong: true })) } : side };
  }
  if (INDIA.test(title) && (DEAL.test(title) || /\blower us tariffs?\b/i.test(title))) {
    const with_ = Object.entries(PARTNERS).filter(([, p]) => p.about.test(title)).map(([k]) => k);
    // "US, EU, UK and Canada: how four deals..." belongs to no single deal; "adding to pacts with Canada and the EU" is about the first one named.
    const first = with_.length === 1 ? with_[0] : with_.length === 2 || /\b(adding|after|following|besides)\b/i.test(title) ? with_.map((k) => [k, title.search(PARTNERS[k].about)] as const).sort((a, b) => a[1] - b[1])[0]?.[0] : null;
    if (first && !(with_.length > 2 && !/\badding|after|following|besides\b/i.test(title)) && !/\b(collapse\w*|call(s|ed)? off|scrap\w*)\b/i.test(title)) return { id: `trade-${first}`, key: "tariff", way: "down", side: PARTNERS[first].side };
    return null;
  }
  if (DEAL.test(title)) return null;
  for (const key of Object.keys(DRIVERS)) {
    if (key === "tariff" || WRONG[key]?.test(title)) continue;
    if (["rupee", "rbi", "inflation", "tax", "capex", "calls", "ai", "green", "sugar", "storm", "rain"].includes(key) && /\b(us|fed|china|uk|canada|japan)('s)? (inflation|cpi|prices|rates?)\b/i.test(title) && !INDIA.test(title)) continue;
    const up = shows(title, key, "up"), down = shows(title, key, "down");
    if ((key === "storm") && down) return /\b(china|chinese|japan\w*|turkey|taiwan|mexico|chile|russia\w*|us|california|europe\w*|afghan\w*|myanmar)\b/i.test(title) ? null : INDIA.test(title) || /odisha|andhra|tamil|chennai|kerala|gujarat|bengal|mumbai|assam|himachal|uttarakhand/i.test(title) ? of(key, "down") : null;
    if (key === "rain" && down) return of(key, "down");
    // A forecast for next year is not what is happening to farmers now.
    if (key === "rain" && up && /\b(may|forecast|in 20\d\d|signals?)\b/i.test(title)) return null;
    if (up !== down) return of(key, up ? "up" : "down");
  }
  return null;
}

// The right word in the wrong sense: a trade war is not a war, and gold imports are not the gold price.
const WRONG: Record<string, RegExp> = { war: /\b(trade|price|tariff|bidding|talent|streaming|cola|quick commerce) wars?\b|war of words|tug of war|\b(wwii|world war)\b/i, gold: /\b(imports?|reserves?|etfs?|medal|loans?|smuggl\w*|seiz\w*)\b/i, oil: /\b(oil|crude)( oil)? imports?\b|palm oil|edible oil/i, rupee: /\bdigital rupee\b|e-rupee/i };
const LIVE = new Set(["oil", "gold", "rupee", "rain", "storm", "war", "inflation", "heat", "illness", "chips"]);
const TALK = /\b(may|might|could|plans? to|planning|possible|awaits?|propos\w*|consider\w*|likely|expected|mulls?|talks?|seeks?|urges?|recommends?|bets|projects?|fears?|draft)\b/i;
const NOT_FINAL = /\b(interim|not settled|framework|joint statement|to sign|set to sign|to be signed|agreed|in principle|yet to|awaits?|fine print|strike)\b/i;
export function stageOf(key: string, titles: string[]): Stage {
  const share = (re: RegExp) => titles.filter((t) => re.test(t)).length / titles.length;
  if ((key === "heat" || key === "chips") && share(TALK) + share(/\bwarns?\b/i) >= 0.5) return "talk";
  // A rate change is done only when most reports say it happened, not that it is expected.
  if (key === "fed" || key === "rbi") return titles.filter((t) => /\b(hiked|hikes|raised|raises|increased|cuts?|lowered|(after|following) .{0,20}(hike|move|cut|increase))\b/i.test(t) && !/\b(may|might|could|bets?|hopes?|forecasts?|expect\w*|likely|fears?|odds|signals?|hints?|projects?|prospects?|will|risk|brings? forward|should|to (hike|raise|cut))\b/i.test(t)).length / titles.length >= 0.4 ? "done" : "talk";
  if (LIVE.has(key)) return "live";
  if (titles.filter((t) => /\b(takes?|comes?|came|enters?|entered|now|kicks?) (effect|in(to)?( force| effect)?)\b/i.test(t) && !/\b(to|may|will|would|could|before|when|until|expected)\b.{0,25}\b(effect|force)\b/i.test(t)).length / titles.length >= 0.2) return "done";
  if (key === "tariff" && titles.some((t) => DEAL.test(t))) return titles.some((t) => /\b(deal|pact|agreement|fta|cepa)\b/i.test(t)) && share(/\btalks?\b/i) < 0.5 ? (titles.some((t) => NOT_FINAL.test(t)) ? "agreed" : "done") : "talk";
  return share(TALK) >= 0.5 ? "talk" : "done";
}

const score = (n: News, newest: number, key = "") => (TRUSTED.test(n.source) ? 3 : 0) - (WEAK_SOURCE.test(n.source) ? 4 : 0) - (OPINION.test(n.title) ? 4 : 0) - (/\b(may|might|could|likely)\b/i.test(n.title) ? 1.5 : 0) - (key !== "gold" && /\b(gold|silver|bitcoin|crypto\w*)\b/i.test(n.title) ? 5 : 0) + (/\d/.test(n.title) ? 1 : 0) + (n.title.length > 40 && n.title.length < 115 ? 1 : 0) + (INDIA.test(n.title) ? 1 : 0) + (ACT.test(n.title) ? 1.5 : 0) + (CORE.test(n.title) ? 1.5 : 0) - (/\bshares?\b|\bstocks?\b|\bsensex\b/i.test(n.title) ? 1 : 0) - Math.min(3, (newest - Date.parse(n.date)) / (12 * 3600000));
export type Group = { read: Read; items: News[] };
/** Reports of the same event, together. Where reports point both ways, the larger and newer side wins. */
export function group(list: News[]): Group[] {
  const by = new Map<string, Group>();
  for (const n of list) { const r = readTitle(n.title); if (!r) continue; const k = `${r.id}|${r.way}`; const g = by.get(k) ?? { read: r, items: [] }; g.items.push(n); by.set(k, g); }
  const size = (g: Group) => new Set(g.items.map((n) => n.source)).size;
  const all = [...by.values()];
  return all.filter((g) => !all.some((o) => o !== g && o.read.id === g.read.id && (size(o) > size(g) || (size(o) === size(g) && all.indexOf(o) < all.indexOf(g)))));
}
export function toEvent({ read, items }: Group): Event {
  const dates = items.map((n) => n.date).sort(), newest = Date.parse(dates.at(-1)!);
  const ranked = [...items].sort((a, b) => score(b, newest, read.key) - score(a, newest, read.key));
  const each = ranked.filter((n, i, a) => a.findIndex((x) => x.source === n.source) === i);
  const outlets = each.length, stage = stageOf(read.key, items.map((n) => n.title));
  const article = each.find((n) => !PAYWALL.test(n.source) && !WEAK_SOURCE.test(n.source) && !OPINION.test(n.title)) ?? each.find((n) => !PAYWALL.test(n.source)) ?? each[0];
  return {
    id: `${read.id}-${read.way}`, key: read.key, way: read.way, kind: stage === "talk" ? read.side.name.replace("are going up", "may go up").replace("are coming down", "may come down") : read.side.name, title: clean(ranked[0].title), why: read.side.gist ?? "", stage,
    level: outlets >= 5 ? "high" : outlets >= 3 ? "medium" : "low",
    hits: read.side.effects.map((h) => ({ ...h, name: INDUSTRIES[h.who].name, strength: h.strong && stage !== "talk" ? "strong" : "mild", moved: null })),
    changes: read.side.changes, sources: each.slice(0, 12).map(({ title, source, url, date }) => ({ title: clean(title), source, url, date })), article: article.url, outlets, first: dates[0], latest: dates.at(-1)!,
  };
}

// Many small unrelated stories fall under these, so a high count means less.
const BROAD = new Set(["capex", "defence", "green", "ai", "war", "heat"]);
const HALF = 12 * 3600000;
/** Widely reported and recent first. */
export const weigh = (e: Event, now: number) => Math.log2(1 + e.outlets) * (e.stage === "talk" ? 0.75 : 1) * (e.id.startsWith("trade-") ? 1.35 : BROAD.has(e.key) ? 0.6 : 1) * Math.pow(0.5, (now - Date.parse(e.latest)) / (2 * HALF)) + e.hits.filter((h) => h.strength === "strong").length * 0.3;

/** Average percent change of an industry from the last close before a moment until now. */
export function since(prices: Map<string, Spark>, symbols: string[], from: number): number | null {
  const moves = symbols.flatMap((s) => {
    const p = prices.get(s);
    if (!p) return [];
    const pts = p.timestamp.map((t, i) => [t * 1000, p.close[i]] as [number, number]).filter(([, c]) => Number.isFinite(c) && c > 0);
    // A daily bar is stamped at the open; its close is known 6 hours 15 minutes later.
    const before = pts.filter(([t]) => t + 6.25 * 3600000 <= from).at(-1);
    // Nothing has traded since the news came out.
    return !before || before === pts.at(-1) ? [] : [(p.price / before[1] - 1) * 100];
  });
  return moves.length ? moves.reduce((a, b) => a + b, 0) / moves.length : null;
}
export function back(p: Spark | undefined, days: number): number | null {
  const pts = (p?.timestamp ?? []).map((t, i) => [t, p!.close[i]] as [number, number]).filter(([, c]) => Number.isFinite(c) && c > 0);
  const from = pts.at(-1 - days);
  return p && from ? (p.price / from[1] - 1) * 100 : null;
}

/** News that names one company we know. */
export function companyNews(list: News[], filings: Filing[] = []): CompanyNews[] {
  const out: CompanyNews[] = [];
  for (const n of list) {
    const named = stocksIn(n.title).filter((s) => about(s)(n));
    if (!named.length || named.length > 2 || WEAK_SOURCE.test(n.source)) continue;
    // "Deal protects exports: Axis Bank" is that bank's opinion, not its news.
    const tail = n.title.match(/:\s*([^:]{3,40})$/)?.[1];
    if (tail && stocksIn(tail).some((s) => s === named[0]) && !about(named[0])({ ...n, title: n.title.slice(0, -tail.length) })) continue;
    if (!(isEvent(n.title) || givesReason(n.title)) || /\b(q[1-4] results (today|date)|target|picks?|focus|brokerages?|record date reminder|intraday|open interest)\b|^(sensex|nifty|stocks? (radar|to)|taking stock)/i.test(n.title) || /\?$/.test(n.title)) continue;
    out.push({ symbol: named[0].symbol, name: named[0].name, title: clean(n.title), source: n.source, url: n.url, date: n.date });
  }
  // "An authority passed an order" with nothing more tells a reader nothing.
  for (const f of filings) { const c = told(f); if (c && findStock(c.symbol) && !(c.way === "down" && /^[^:]+\.$|announcement under/i.test(c.title))) out.push(c); }
  return out.sort((a, b) => b.date.localeCompare(a.date)).filter((x, i, a) => a.findIndex((y) => y.symbol === x.symbol && (alike(y.title, x.title, 0.4) || y.filing)) === i)
    .filter((x, i, a) => a.slice(0, i).filter((y) => y.symbol === x.symbol).length < 2);
}
// NSE's own category for a filing decides what it is; guessing from loose words gets warnings and wins mixed up.
export const CATEGORY: [RegExp, Way | null, string][] = [
  [/bagging|receiving of orders/i, "up", "Won a new order"],
  [/fraud|default|arrest/i, "down", "Told the exchange about a fraud, default or arrest"],
  [/action\(?s?\)? .*orders? passed/i, "down", "An authority took action or passed an order against it"],
  [/insolvency|winding up/i, "down", "Insolvency or winding-up news"],
  [/strike|lockout|disruption|shut ?down/i, "down", "Work was disrupted"],
  [/^buy ?back/i, "up", "Plans to buy back its own shares"],
  [/^bonus/i, "up", "Plans to give bonus shares"],
  [/amalgamation|merger|demerger|arrangement/i, null, "Merger or split news"],
  [/^acquisition/i, null, "Is buying another company or a stake in one"],
];
const BARE = /^(bagging|receiving|action|fraud|acquisition|update|updates|general updates?|amalgamation|buy ?back|bonus)\b.{0,60}$/i;
export function told(f: Filing): (CompanyNews & { way: Way | null }) | null {
  const hit = CATEGORY.find(([re]) => re.test(f.subject));
  const known = findStock(`${f.symbol}.NS`), same = norm(f.name).replace(/ /g, "").slice(0, 3).toUpperCase() === f.symbol.slice(0, 3);
  if (!hit || (!known && !same)) return null;
  return { symbol: `${f.symbol}.NS`, name: known?.name ?? f.name.replace(/\s+(Limited|Ltd\.?)$/i, ""), way: hit[1], title: BARE.test(f.text) ? `${hit[2]}.` : `${hit[2]}: ${f.text}`, source: "Company filing, NSE", url: f.url, date: f.date, filing: true };
}

const BUSINESS = /\b(rs\.?|₹|crore|lakh|billion|bn|million|rbi|sebi|gst|budget|cabinet|centre|government|govt|ministry|exports?|imports?|tariffs?|duty|tax|investments?|invests?|banks?|lenders?|loans?|rates?|prices?|output|production|demand|sales|orders?|plants?|capacity|expansion|ipo|stake|merger|acquir\w*|deal|project|scheme|policy|rules?|norms|pmi|gdp|growth|fii|fpi|foreign investors|oil|gas|coal|steel|cement|power|solar|telecom|5g|railways?|airlines?|autos?|vehicles?|ev|housing|semiconductor|data cent(er|re)s?|gold|rupee)\b/i;
/** Everything else worth knowing, newest first, one line per story and not too much from one publisher. */
export function moreNews(list: News[], used: Source[]): MoreNews[] {
  const out: News[] = [], per = new Map<string, number>();
  const fit = list.filter((n) => INDIA_ISH.test(`${n.title} ${n.source}`) && BUSINESS.test(n.title) && TRUSTED.test(n.source) && !WEAK_SOURCE.test(n.source) && n.title.split(" ").length >= 6 && !/\?|^(how|why|what)\b|live updates?|^(stocks? radar|taking stock|result of the)|\bauction\b|\bopinion\b|editorial|\b(slams?|kharge|rahul gandhi)\b/i.test(n.title));
  // Publishers that are free to open come before ones that may ask for a subscription.
  for (const n of [...fit].sort((a, b) => Number(PAYWALL.test(a.source)) - Number(PAYWALL.test(b.source)) || b.date.localeCompare(a.date))) {
    const daily = /\b(sensex|nifty)\b/i; if (out.length >= 24 || (daily.test(n.title) && out.filter((o) => daily.test(o.title)).length >= 2) || (per.get(n.source) ?? 0) >= 7 || used.some((u) => u.url === n.url || alike(u.title, n.title, 0.6)) || out.some((o) => alike(o.title, n.title, 0.5))) continue;
    per.set(n.source, (per.get(n.source) ?? 0) + 1); out.push(n);
  }
  return out.sort((a, b) => b.date.localeCompare(a.date)).map(({ title, source, url, date }) => ({ title: clean(title), source, url, date }));
}
const INDIA_ISH = /\b(india\w*|rs\.?|₹|crore|lakh|rbi|sebi|gst|centre|nifty|sensex|modi|delhi|mumbai|gujarat|maharashtra|tamil nadu|karnataka|odisha|telangana|andhra|assam|bihar|punjab|rajasthan|kerala|oil|opec|fed)\b/i;

const unxml = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&amp;/g, "&").replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/<[^>]+>/g, "").trim();
/** Notices straight from the people who make the rules. */
const OFFICIAL: [string, string, RegExp][] = [
  ["https://www.rbi.org.in/pressreleases_rss.xml", "Reserve Bank of India", /repo|monetary policy|risk weight|guidelines|norms|draft|directions|licen[cs]e|liquidity/i],
  ["https://www.sebi.gov.in/sebirss.xml", "SEBI", /framework|regulations?,? 20|circular|review|relax|curb|consultation/i],
  ["https://www.federalreserve.gov/feeds/press_monetary.xml", "US Federal Reserve", /./],
];
async function official(): Promise<News[]> {
  const got = await Promise.allSettled(OFFICIAL.map(async ([url, source, keep]) => (await (await get(url, { ms: 4000 })).text()).split(/<item>/i).slice(1, 40).flatMap((x): News[] => {
    const tag = (n: string) => unxml(x.match(new RegExp(`<${n}[^>]*>([\\s\\S]*?)</${n}>`, "i"))?.[1] ?? "");
    const d = new Date(tag("pubDate")), title = tag("title");
    return title && keep.test(title) && !isNaN(+d) && Date.now() - +d < 4 * DAY && +d <= Date.now() + 3600000 ? [{ title, source, url: tag("link"), date: d.toISOString() }] : [];
  })));
  return got.flatMap((g) => (g.status === "fulfilled" ? g.value : []));
}

const orNull = <T,>(p: Promise<T>) => p.catch(() => null);
let last: { at: number; feed: Promise<Feed> } | null = null;
/** The feed as of now. People refreshing within half a minute of each other share one reading. */
export function feed(now = Date.now()): Promise<Feed> {
  if (last && now - last.at < 30_000) return last.feed;
  const mine = { at: now, feed: build(now) };
  last = mine;
  mine.feed.catch(() => { if (last === mine) last = null; });
  return mine.feed;
}
async function build(now: number): Promise<Feed> {
  const weekday = new Date(now + 5.5 * 3600000).getUTCDay(), days = weekday === 0 || weekday === 1 ? 3 : 2;
  const soon = <T,>(p: Promise<T>, ms: number, or: T) => Promise.race([p.catch(() => or), new Promise<T>((r) => setTimeout(() => r(or), ms))]);
  let [got, rules, filed] = await Promise.all([Promise.allSettled(TOPICS.map((q) => news(q, { days, limit: 30, keep: relevant, quick: true }))), soon(official(), 2500, []), soon<Filing[] | null>(todaysFilings(), 2500, null)]);
  // If the main news search is down, ask the second one for the main topics only: it allows few questions.
  if (got.every((g) => g.status === "rejected")) got = await Promise.allSettled(TOPICS.slice(0, 8).map((q) => news(q, { days, limit: 30, keep: relevant })));
  if (got.every((g) => g.status === "rejected")) throw new Error("no headlines");
  const seen = new Set<string>();
  const list = [...rules, ...got.flatMap((g) => (g.status === "fulfilled" ? g.value : []))].filter((n) => { const k = `${n.source}|${norm(n.title).slice(0, 60)}`; return !seen.has(k) && !!seen.add(k); });
  return assemble(list, filed ?? [], now, (s) => orNull(sparks(s, "1mo")).then((m) => m ?? new Map()));
}

export async function assemble(list: News[], filings: Filing[], now: number, prices: (symbols: string[]) => Promise<Map<string, Spark>>): Promise<Feed> {
  let events = group(list).map(toEvent).filter((e) => e.outlets >= 2 || (e.stage === "done" && TRUSTED.test(e.sources[0].source) && !OPINION.test(e.title)))
    .filter((e) => !(LIVE.has(e.key) && e.stage === "talk") && !(BROAD.has(e.key) && e.outlets < 4));
  const company = companyNews(list, filings);
  const stocks = [...new Set([...events.flatMap((e) => e.hits.flatMap((h) => INDUSTRIES[h.who].stocks.map((s) => `${s}.NS`))), ...company.map((c) => c.symbol)])];
  const got = await prices([...new Set(["^NSEI", "^BSESN", "BZ=F", "INR=X", "GC=F", ...events.flatMap((e) => e.hits.flatMap((h) => tracked(h.who))), ...stocks])]);
  // Oil, gold and the rupee wobble every day. They are news only when the price itself has really moved that way this week.
  const real: Record<string, [number | null, number]> = { oil: [back(got.get("BZ=F"), 5), 2], gold: [back(got.get("GC=F"), 5), 1.5], rupee: [neg(back(got.get("INR=X"), 5)), 0.7] };
  events = events.filter((e) => { const r = real[e.key]; return !r || r[0] == null || (Math.abs(r[0]) >= r[1] && (r[0] > 0) === (e.way === "up")); });
  for (const e of events) for (const h of e.hits) h.moved = since(got, tracked(h.who), Date.parse(e.first));
  events.sort((a, b) => weigh(b, now) - weigh(a, now));
  events = events.slice(0, 18);
  const quotes: Record<string, Quote> = {};
  for (const s of stocks) { const p = got.get(s); if (p) quotes[s] = { name: findStock(s)?.name ?? s.replace(/\.NS$/, ""), price: p.price, day: p.pct, week: back(p, 5) }; }
  // Companies whose price has moved most come first, then the newest news.
  const heat = (c: CompanyNews) => Math.min(8, Math.abs(quotes[c.symbol]?.day ?? 0)) - (now - Date.parse(c.date)) / (8 * 3600000) - (c.filing ? 1 : 0);
  const used = [...events.flatMap((e) => e.sources), ...company];
  const idx = [["^NSEI", "NIFTY 50"], ["^BSESN", "SENSEX"]].flatMap(([s, name]) => { const p = got.get(s); return p ? [{ name, pct: p.pct, price: p.price }] : []; });
  const t = got.get("^NSEI")?.time;
  return { checkedAt: new Date(now).toISOString(), events, company: company.sort((a, b) => heat(b) - heat(a)).slice(0, 20), more: moreNews(list, used), quotes, market: idx, asOf: t ? new Date(t * 1000).toISOString() : null, publishers: new Set(list.map((n) => n.source)).size, read: list.length };
}
const neg = (n: number | null) => (n == null ? null : -n);

/** Events that touch one company through its industry. */
export const touching = (events: Event[], industries: string[]) => events.flatMap((e) => { const h = e.hits.find((x) => industries.includes(x.who)); return h ? [{ event: e, hit: h }] : []; });
export type { Source };
