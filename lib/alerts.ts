import { createHash } from "node:crypto";
import * as webpush from "web-push";
import { industriesOf, touching, type Radar } from "./radar.ts";
import { findStock } from "./stocks.ts";
import { change, load, save } from "./store.ts";
import { istDay, pct } from "./text.ts";
import { search, sparks } from "./yahoo.ts";

/** A phone that asked for alerts, and which companies it follows. Amounts and prices paid are never sent here. */
export type Phone = { endpoint: string; keys: { p256dh: string; auth: string }; stocks: { symbol: string; name: string; industries: string[] }[]; since: string };
type Keys = { publicKey: string; privateKey: string };
export type Message = { title: string; body: string; url: string; tag: string };

const FILE = "phones.json";
// Only the real message services, so nobody can make this server call another address.
const SERVICES = /^https:\/\/(fcm\.googleapis\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)\//;
export const okEndpoint = (e: unknown): e is string => typeof e === "string" && e.length < 700 && SERVICES.test(e);

/** Made once on the server and kept in private storage; no one ever sees or types it. */
export async function keys(): Promise<Keys> {
  const old = await load<Keys>("push-keys.json");
  if (old) return old.value;
  const made = webpush.generateVAPIDKeys();
  await save("push-keys.json", made);
  return (await load<Keys>("push-keys.json", true))?.value ?? made;
}

async function send(phone: Phone, m: Message, k: Keys): Promise<"ok" | "gone" | "failed"> {
  try {
    await webpush.sendNotification({ endpoint: phone.endpoint, keys: phone.keys }, JSON.stringify(m), { TTL: 6 * 3600, urgency: "high", timeout: 8000, vapidDetails: { subject: "https://stock-explainer-sage.vercel.app", ...k } });
    return "ok";
  } catch (e: any) { console.warn("[alerts]", e?.statusCode ?? e?.message); return e?.statusCode === 404 || e?.statusCode === 410 ? "gone" : "failed"; }
}

export async function join(body: any): Promise<boolean> {
  const sub = body?.sub;
  if (!okEndpoint(sub?.endpoint) || typeof sub.keys?.p256dh !== "string" || typeof sub.keys?.auth !== "string" || sub.keys.p256dh.length > 120 || sub.keys.auth.length > 60) throw new Error("bad subscription");
  const symbols: string[] = (Array.isArray(body.symbols) ? body.symbols : []).map(String).filter((s: string) => /^[A-Z0-9&.^-]{1,24}\.(NS|BO)$/.test(s)).slice(0, 30);
  const stocks = await Promise.all(symbols.map(async (symbol) => {
    const known = findStock(symbol), hit = known ? null : (await search(symbol.replace(/\.(NS|BO)$/, "")).catch(() => [])).find((h) => h.symbol === symbol);
    return { symbol, name: known?.name ?? (hit?.name ?? symbol.replace(/\.(NS|BO)$/, "")).replace(/\s+(Limited|Ltd\.?)$/i, ""), industries: industriesOf(symbol, hit?.industry, hit?.sector) };
  }));
  const phone: Phone = { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth }, stocks, since: new Date().toISOString() };
  const all = await change<Phone[]>(FILE, [], (old) => { const rest = old.filter((p) => p.endpoint !== phone.endpoint); if (rest.length >= 40) throw new Error("full"); return [...rest, phone]; });
  if (body.test !== true) return all.length > 0;
  return (await send(phone, { title: "Alerts are on", body: stocks.length ? `You will hear about big news for ${stocks.slice(0, 3).map((s) => s.name).join(", ")}${stocks.length > 3 ? " and others" : ""}.` : "You will hear about big market news. Add your stocks to get news about them too.", url: "/?t=mine", tag: "test" }, await keys())) === "ok";
}
export const leave = (endpoint: string) => change<Phone[]>(FILE, [], (old) => old.filter((p) => p.endpoint !== endpoint));

const hourIn = (t: number) => Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: "Asia/Kolkata" }).format(t)) + new Date(t + 5.5 * 3600000).getUTCMinutes() / 60;
export type Prices = Map<string, { pct: number; time: number }>;
/** What each phone should hear now. Pure, so it can be tested. */
export function compose(phone: Phone, radar: Radar, prices: Prices, now: number): (Message & { key: string })[] {
  const id = createHash("sha256").update(phone.endpoint).digest("hex").slice(0, 10), today = istDay(now), hour = hourIn(now);
  if (hour < 7.5 || hour >= 22) return [];
  const told = (k: string) => radar.sent.includes(`${id}|${k}`), count = radar.sent.filter((s) => s.startsWith(`${id}|`) && s.endsWith(`|${today}`) && !s.includes("|day|")).length;
  const out: (Message & { key: string })[] = [];
  const add = (k: string, m: Omit<Message, "tag">) => { if (!radar.sent.some((s) => s.startsWith(`${id}|${k}|`)) && !told(k)) out.push({ ...m, tag: k, key: `${id}|${k}|${today}` }); };

  for (const s of phone.stocks) {
    const p = prices.get(s.symbol);
    if (p && istDay(p.time * 1000) === today && Math.abs(p.pct) >= 5) add(`move|${s.symbol}|${today}`, { title: `${s.name} is ${p.pct > 0 ? "up" : "down"} ${Math.abs(p.pct).toFixed(1)}% today`, body: "Tap to see why.", url: `/?q=${encodeURIComponent(s.symbol.replace(/\.(NS|BO)$/, ""))}` });
    const c = radar.company.find((x) => x.symbol === s.symbol);
    if (c) add(`co|${c.url.slice(-40)}`, { title: `${s.name}: news from the company`, body: c.text.slice(0, 160), url: `/?q=${encodeURIComponent(s.symbol.replace(/\.(NS|BO)$/, ""))}` });
  }
  for (const e of radar.events) {
    if (e.level === "low" || Date.parse(e.latest) < Date.parse(phone.since) - 6 * 3600000) continue;
    const mine = phone.stocks.flatMap((s) => { const h = touching([e], s.industries)[0]?.hit; return h ? [{ s, h }] : []; });
    if (!mine.length && e.level !== "high") continue;
    const body = mine.length ? `${mine[0].h.way === "up" ? "Likely to help" : "Likely to hurt"} ${mine.filter((m) => m.h.way === mine[0].h.way).map((m) => m.s.name).slice(0, 3).join(", ")}. ${mine[0].h.why}`
      : [["up", "Likely to help"], ["down", "Likely to hurt"]].flatMap(([w, t]) => { const n = e.hits.filter((h) => h.way === w).map((h) => h.name.toLowerCase()).slice(0, 2); return n.length ? [`${t} ${n.join(" and ")}.`] : []; }).join(" ");
    add(`ev|${e.id}`, { title: e.title, body, url: `/?e=${encodeURIComponent(e.id)}` });
  }
  const allowed = out.slice(0, Math.max(0, 5 - count));
  const nifty = prices.get("^NSEI");
  if (hour >= 15.75 && nifty && istDay(nifty.time * 1000) === today && !radar.sent.some((s) => s.startsWith(`${id}|day|${today}`))) {
    const mine = phone.stocks.flatMap((s) => { const p = prices.get(s.symbol); return p && istDay(p.time * 1000) === today ? [{ n: s.name, p: p.pct }] : []; }).sort((a, b) => Math.abs(b.p) - Math.abs(a.p));
    allowed.push({ title: `Today's market: NIFTY 50 ${pct(nifty.pct)}`, body: mine.length ? `${mine.slice(0, 4).map((m) => `${m.n} ${pct(m.p)}`).join(", ")}. Tap to see why.` : "Tap to see what moved and what is coming.", url: mine.length ? "/?t=mine" : "/", tag: "day", key: `${id}|day|${today}` });
  }
  return allowed;
}

export async function deliver(radar: Radar, now = Date.now()): Promise<{ phones: number; sent: number }> {
  const phones = (await load<Phone[]>(FILE, true))?.value ?? [];
  if (!phones.length) return { phones: 0, sent: 0 };
  const prices: Prices = await sparks(["^NSEI", ...new Set(phones.flatMap((p) => p.stocks.map((s) => s.symbol)))]).catch(() => new Map());
  const k = await keys(), gone: string[] = [], sent: string[] = [];
  for (const phone of phones) for (const { key, ...m } of compose(phone, radar, prices, now)) {
    const r = await send(phone, m, k);
    if (r === "ok") sent.push(key);
    if (r === "gone") { gone.push(phone.endpoint); break; }
  }
  if (sent.length) await save("radar.json", { ...radar, sent: [...radar.sent, ...sent].slice(-400) });
  if (gone.length) await change<Phone[]>(FILE, [], (old) => old.filter((p) => !gone.includes(p.endpoint)));
  return { phones: phones.length, sent: sent.length };
}
