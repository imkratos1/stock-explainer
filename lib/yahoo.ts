import { get } from "./http.ts";
import type { Bar, Series } from "./types.ts";

const HOSTS = ["https://query1.finance.yahoo.com", "https://query2.finance.yahoo.com"];
async function json(path: string, revalidate = 60): Promise<any> {
  let last: unknown;
  for (const host of HOSTS) {
    try { return await (await get(host + path, { revalidate })).json(); } catch (e) { last = e; }
  }
  throw last;
}
export const quoteUrl = (symbol: string) => `https://finance.yahoo.com/quote/${encodeURIComponent(symbol)}`;

/** Daily bars. Closes are adjusted for splits and bonuses, not dividends, so they match what a broker app shows. */
export async function series(symbol: string, range = "2y"): Promise<Series> {
  const r = (await json(`/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=1d`))?.chart?.result?.[0];
  if (!r?.meta || !Number.isFinite(r.meta.regularMarketPrice)) throw new Error(`No price found for ${symbol}`);
  const m = r.meta, q = r.indicators?.quote?.[0] ?? {};
  const bars: Bar[] = (r.timestamp ?? []).flatMap((t: number, i: number) => {
    const [o, h, l, c] = [q.open?.[i], q.high?.[i], q.low?.[i], q.close?.[i]];
    return [o, h, l, c].every((x) => Number.isFinite(x) && x > 0) ? [{ t, o, h, l, c, v: q.volume?.[i] ?? 0 }] : [];
  });
  const period = m.currentTradingPeriod?.regular;
  const now = Date.now() / 1000;
  return {
    symbol: m.symbol ?? symbol,
    name: m.longName ?? m.shortName ?? symbol,
    exchange: m.fullExchangeName ?? "",
    price: m.regularMarketPrice,
    time: m.regularMarketTime,
    prevClose: Number.isFinite(m.fulldayChange) && Number.isFinite(m.fulldayPrice) ? m.fulldayPrice - m.fulldayChange : null,
    open: !!period && now >= period.start && now <= period.end,
    high52: m.fiftyTwoWeekHigh ?? null,
    low52: m.fiftyTwoWeekLow ?? null,
    bars,
  };
}

export type Spark = { symbol: string; price: number; pct: number; time: number; close: number[]; timestamp: number[] };
/** Many symbols at once. Yahoo takes 20 per call. */
export async function sparks(symbols: string[], range = "5d"): Promise<Map<string, Spark>> {
  const out = new Map<string, Spark>();
  const groups: string[][] = [];
  for (let i = 0; i < symbols.length; i += 20) groups.push(symbols.slice(i, i + 20));
  const got = await Promise.allSettled(groups.map((g) => json(`/v8/finance/spark?symbols=${g.map(encodeURIComponent).join(",")}&range=${range}&interval=1d`)));
  for (const g of got) if (g.status === "fulfilled") for (const [symbol, s] of Object.entries<any>(g.value ?? {})) {
    if (!Number.isFinite(s?.fulldayPrice) || !Number.isFinite(s?.fulldayChangePercent)) continue;
    out.set(symbol, { symbol, price: s.fulldayPrice, pct: s.fulldayChangePercent, time: s.timestamp?.at(-1) ?? 0, close: s.close ?? [], timestamp: s.timestamp ?? [] });
  }
  return out;
}

export type Hit = { symbol: string; name: string; industry?: string; sector?: string };
export async function search(q: string): Promise<Hit[]> {
  const j = await json(`/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=12&newsCount=0&region=IN&enableFuzzyQuery=true`, 86400);
  const hits: Hit[] = (j?.quotes ?? [])
    .filter((x: any) => x?.quoteType === "EQUITY" && /\.(NS|BO)$/.test(x.symbol ?? ""))
    .map((x: any) => ({ symbol: x.symbol, name: x.longname ?? x.shortname ?? x.symbol, industry: x.industry, sector: x.sector }));
  // The same company on both exchanges is one answer; NSE first because it trades more.
  const seen = new Set<string>();
  return hits.sort((a, b) => Number(b.symbol.endsWith(".NS")) - Number(a.symbol.endsWith(".NS")))
    .filter((h) => { const k = h.symbol.replace(/\.(NS|BO)$/, ""); if (seen.has(k) || seen.has(h.name)) return false; seen.add(k); seen.add(h.name); return true; });
}

export type Fundamentals = { yearEnd: string; profit: number | null; profitPrev: number | null; equity: number | null; debt: number | null; shares: number | null };
export async function fundamentals(symbol: string): Promise<Fundamentals | null> {
  const types = ["annualNetIncome", "annualStockholdersEquity", "annualTotalDebt", "annualOrdinarySharesNumber"];
  const end = Math.floor(Date.now() / 86400000) * 86400;
  const j = await json(`/ws/fundamentals-timeseries/v1/finance/timeseries/${encodeURIComponent(symbol)}?type=${types.join(",")}&period1=${end - 4 * 366 * 86400}&period2=${end}`, 86400);
  const by: Record<string, Record<string, number>> = {};
  for (const r of j?.timeseries?.result ?? []) {
    const type = r?.meta?.type?.[0];
    for (const x of r?.[type] ?? []) if (x?.currencyCode === "INR" && Number.isFinite(x?.reportedValue?.raw)) (by[type] ??= {})[x.asOfDate] = x.reportedValue.raw;
  }
  const years = Object.keys(by.annualNetIncome ?? {}).sort();
  const yearEnd = years.at(-1);
  if (!yearEnd) return null;
  // Every figure must come from the same year end, or the ratio is meaningless.
  const at = (t: string) => by[t]?.[yearEnd] ?? null;
  return {
    yearEnd, profit: at("annualNetIncome"), profitPrev: years.length > 1 ? by.annualNetIncome[years.at(-2)!] : null,
    equity: at("annualStockholdersEquity"), debt: at("annualTotalDebt"), shares: at("annualOrdinarySharesNumber"),
  };
}

/** Profit of the last few quarters, oldest first. */
export async function quarters(symbol: string): Promise<{ end: string; profit: number }[]> {
  const end = Math.floor(Date.now() / 86400000) * 86400;
  const j = await json(`/ws/fundamentals-timeseries/v1/finance/timeseries/${encodeURIComponent(symbol)}?type=quarterlyNetIncome&period1=${end - 2 * 366 * 86400}&period2=${end}`, 43200);
  return (j?.timeseries?.result?.[0]?.quarterlyNetIncome ?? []).flatMap((x: any) => (x?.currencyCode === "INR" && Number.isFinite(x?.reportedValue?.raw) ? [{ end: x.asOfDate as string, profit: x.reportedValue.raw as number }] : [])).sort((a: any, b: any) => a.end.localeCompare(b.end));
}
