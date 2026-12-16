import test from "node:test";
import assert from "node:assert/strict";
import { DRIVERS, spot, whatIf } from "../lib/drivers.ts";
import { INDUSTRIES, industriesOf } from "../lib/industries.ts";
import { companyNews, mark, plainRead, since } from "../lib/radar.ts";
import { holdingIn, lean, trading, worstFall } from "../lib/outlook.ts";
import { check } from "../lib/checklist.ts";
import { compose, okEndpoint } from "../lib/alerts.ts";
import { codeFor } from "../lib/filings.ts";
import { asksAhead, isEvent } from "../lib/check.ts";
import { about, newsQuery } from "../lib/news.ts";
import { findStock } from "../lib/stocks.ts";

const D = 86400000, H = 3600000, T = Date.parse("2026-12-16T11:00:00Z");
test("every effect names a known industry, and no side both helps and hurts the same one", () => {
  for (const [k, d] of Object.entries(DRIVERS)) for (const way of ["up", "down"]) {
    const who = d[way].effects.map((e) => e.who);
    assert.ok(who.length && who.every((w) => INDUSTRIES[w]), `${k} ${way}`);
    assert.equal(new Set(who).size, who.length, `${k} ${way}`);
    assert.ok(d[way].changes && d[way].effects.every((e) => e.why.endsWith(".") && !/\d/.test(e.why)), `${k} ${way}`);
  }
  for (const i of Object.values(INDUSTRIES)) for (const s of i.stocks) assert.ok(findStock(`${s}.NS`), s);
});
test("headlines are read the right way round, or not at all", () => {
  const is = (t, want) => assert.deepEqual(spot(t) && `${spot(t).key} ${spot(t).way}`, want, t);
  is("Crude oil prices fall as OPEC raises output", "oil down"); is("Rupee hits record low against dollar", "rupee down"); is("Fed cuts rates, signals pause", "fed down");
  is("RBI keeps repo rate unchanged", null); is("Maharashtra drought hits crops", "rain down"); is("Steel ministry proposes safeguard duty", "steel up"); is("US court blocks H-1B fee hike", null);
});
test("what-if questions use the rulebook", () => {
  for (const [q, want] of [["If oil gets costlier, who gains?", "Oil is getting costlier"], ["if rupee falls which stocks gain", "The rupee is getting weaker"], ["what happens if interest rates go down", "Indian interest rates are coming down"], ["if there is war who benefits", "War or rising tension"]]) assert.equal(whatIf(q)?.side.name, want, q);
  for (const q of ["why did SBI fall", "which is better HDFC or ICICI", "what is a dividend?"]) assert.equal(whatIf(q), null, q);
});
test("without AI, headlines about the same thing are grouped", () => {
  const n = (title) => ({ title, source: "P", url: title, date: "" });
  const got = plainRead([n("Crude oil prices fall"), n("Brent slips on glut"), n("Film wins award")]);
  assert.equal(got.length, 1); assert.deepEqual(got[0].ids, [1, 2]);
});

const bar = (iso, c) => [Date.parse(`${iso}T03:45:00Z`) / 1000, c];
const spark = (pts) => ({ symbol: "x", price: pts.at(-1)[1], pct: 0, time: 0, timestamp: pts.map((p) => p[0]), close: pts.map((p) => p[1]) });
const week = ["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-14"];
test("moves are counted from the close before the news", () => {
  const m = new Map([["A", spark([bar("2026-12-14", 100), bar("2026-12-15", 110), bar("2026-12-16", 121)])]]);
  assert.equal(since(m, ["A"], Date.parse("2026-12-15T12:00:00Z")).toFixed(1), "10.0");
  assert.equal(since(m, ["A"], Date.parse("2026-12-16T12:00:00Z")), null, "no trading since the news");
  assert.equal(since(m, ["A"], Date.parse("2026-12-15T05:00:00Z")).toFixed(1), "21.0");
});
test("a call is scored against the market and only after it was made", () => {
  // Airlines jump 20% on the day of the call itself; after that they lag the market.
  const m = new Map([["INDIGO.NS", spark(week.map((d, i) => bar(d, [120, 119, 118, 117, 116, 115][i])))], ["^NSEI", spark(week.map((d) => bar(d, 100)))]]);
  const c = { id: "1", event: "e", who: "airlines", way: "up", at: "2026-12-07T06:00:00Z", due: "2026-12-14T11:00:00Z" };
  assert.equal(mark([c], m, T)[0].result, "wrong");
  assert.equal(mark([{ ...c, way: "down" }], m, T)[0].result, "right");
  assert.equal(mark([{ ...c, due: "2026-12-20T11:00:00Z" }], m, T)[0].result, undefined);
});
// Copied from NSE's feed, 16 Dec 2026.
test("company filings go by NSE's own category", () => {
  const f = (symbol, name, subject, text) => ({ symbol, name, subject, text, url: text, date: "2026-12-16" });
  const got = companyNews([
    f("RPPINFRA", "RPP Infra Projects Limited", "Bagging/Receiving of orders/contracts", "Bagging/Receiving of orders/contracts"),
    f("CHOLAFIN", "Cholamandalam Investment and Finance Company Limited", "Action(s) initiated or orders passed", "The receipt of GST Assessment order from Office of the Joint Commissioner"),
    f("DCM", "DCM Limited", "Action(s) initiated or orders passed", "Administrative warning letter received from SEBI"),
    f("HEXT", "Hexaware Technologies", "Updates", "Hexaware Wins Golden Peacock Award"), f("JEENASIKHO", "Jeena Sikho Lifecare", "General Updates", "Receipt of Disclosure under Regulation 29(2)"),
    f("LAKSHMITS", "Some Other Company", "Bagging/Receiving of orders/contracts", "Bagging/Receiving of orders/contracts"),
  ]);
  assert.deepEqual(got.map((x) => [x.symbol, x.way]), [["CHOLAFIN.NS", "down"], ["RPPINFRA.NS", "up"], ["DCM.NS", "down"]]);
  assert.equal(got[1].text, "Won a new order.");
  assert.equal(codeFor("ULTRACEMCO1", "UltraTech Cement Limited"), "ULTRACEMCO"); assert.equal(codeFor("AJAX123", "Ajax Engineering Limited"), "AJAX"); assert.equal(codeFor("TCS", "Tata Consultancy Services Limited"), "TCS");
});
test("industries: own list first, then Yahoo's label", () => {
  assert.deepEqual(industriesOf("KIRLOSENG.NS", "Specialty Industrial Machinery"), ["engines"]);
  assert.deepEqual(industriesOf("ZZZ.NS", "Airlines"), ["airlines"]);
  assert.deepEqual(industriesOf("ZZZ.NS", "Unknown"), []);
});

test("questions with a buying price", () => {
  assert.deepEqual(holdingIn("my avg is 1,540.50 for 20 shares, will it rise"), { avg: 1540.5, qty: 20 });
  assert.deepEqual(holdingIn("i bought 50 shares at 1620 should i hold"), { avg: 1620, qty: 50 });
  assert.deepEqual(holdingIn("average price 900"), { avg: 900, qty: null });
  assert.equal(holdingIn("is it worth holding?"), null);
  for (const q of ["is it worth holding??", "will it increase in coming days", "What could happen to bank stocks?"]) assert.ok(asksAhead(q), q);
  assert.ok(!asksAhead("compare TCS and Infosys"));
});
test("what the trading shows: Kirloskar, 16 Dec 2026", () => {
  const days = []; for (let t = Date.parse("2026-10-01T03:45:00Z"); t < Date.parse("2026-12-16"); t += D) if (![0, 6].includes(new Date(t).getUTCDay())) days.push(t / 1000);
  const c = days.map((_, i) => (i < days.length - 5 ? 1701.8 : [1690, 1650, 1600, 1580, 1552.6][i - days.length + 5]));
  const bars = [...days, Date.parse("2026-12-16T03:45:00Z") / 1000].map((t, i) => { const x = c[i] ?? 1678.4; return { t, o: x, h: i === 5 ? 2720 : x, l: x, c: x, v: i === days.length ? 3e5 : 1e5 }; });
  const got = trading({ price: 1678.4, time: T / 1000, prevClose: 1552.6, open: false, bars });
  assert.match(got[0], /fell 8\.8% in the five trading days before, and this move won back about 84% of that/);
  assert.match(got[1], /3\.0 times the usual/);
  assert.match(got[2], /38% below/);
});
test("worst fall and balance", () => {
  assert.equal(worstFall([100, 120, 60, 90].map((c, i) => ({ t: T / 1000 + i * 86400, c }))).pct, -50);
  const p = (weight) => [{ text: "", weight }];
  assert.equal(lean(p(2), p(1)), "mixed"); assert.equal(lean(p(3), p(1)), "positive"); assert.equal(lean([], p(2)), "negative");
});
test("news about an event, not about the price", () => {
  assert.ok(isEvent("Reliance To Pay Rs 16,371 Crore To Settle Decade-Old Gas Dispute"));
  for (const t of ["Reliance shares slip 2%", "Reliance share price today", "Why is Reliance in focus?", "Small Gas Engine Market Size, Forecasts Report 2026-2035", "Compare with KIRLOSKAR INDUSTRIES", "Kirloskar Oil Engines KIRLOSENG Analyst Meetings December 2026", "Nifty 50 dips 200 points; RIL among major drags"]) assert.ok(!isEvent(t), t);
});

const x = { name: "Acme", symbol: "ACME.NS", price: 500, asOf: "", industries: [{ key: "it", name: "IT companies" }], week: 2, month: 3, year: 10, worst: { pct: -40, from: "", to: "" }, swing: 1, turnover: 1e9, below200: false, rsi: 50, offHigh: -5, pe: 20, loss: false, growth: 10, debt: 0.2, roe: 15, cap: 1e12, results: null, hurt: [], help: [] };
test("check before you buy", () => {
  const t = (y, amount = 10000, held = [], idea = "studied") => check({ ...x, ...y }, amount, held, idea, T);
  assert.equal(t({}).flags.length, 0);
  assert.match(t({}).worst, /₹10,000 into ₹6,000, a loss of ₹4,000/);
  assert.match(t({ week: 14 }).flags[0].title, /after a big rise/);
  assert.match(t({}, 10000, [], "tip").flags[0].title, /tip/);
  const held = [{ symbol: "SBIN.NS", name: "SBI", qty: 10, avg: 1000, price: 1000 }];
  assert.match(t({}, 10000, held).flags[0].title, /50% of your money/);
  assert.equal(t({}, 1000, held).flags.length, 0);
  assert.ok(t({}, 100, [...held, { symbol: "ACME.NS", name: "Acme", qty: 1, avg: 600, price: 500 }]).flags.some((f) => /at a loss/.test(f.title)));
  assert.ok(t({ results: "2026-12-20T00:00:00Z" }).flags.some((f) => /days away/.test(f.title)));
  assert.ok(t({ price: 8 }).flags.some((f) => f.level === "stop"));
});

test("alerts: the right phone, once, and not at night", () => {
  const phone = { endpoint: "https://fcm.googleapis.com/x", keys: {}, since: "2026-12-16T00:00:00Z", stocks: [{ symbol: "SBIN.NS", name: "State Bank of India", industries: ["psubank"] }] };
  const ev = { id: "rain-down-1", key: "rain", way: "down", title: "Drought hits crops", level: "medium", latest: "2026-12-16T09:00:00Z", hits: [{ who: "psubank", way: "down", name: "Government banks", why: "Farmers may struggle to repay." }] };
  const radar = { events: [ev], company: [], sent: [] }, prices = new Map([["^NSEI", { pct: -0.9, time: T / 1000 }], ["SBIN.NS", { pct: -5.2, time: T / 1000 }]]);
  const got = compose(phone, radar, prices, T);
  assert.deepEqual(got.map((m) => m.title), ["State Bank of India is down 5.2% today", "Drought hits crops", "Today's market: NIFTY 50 −0.90%"]);
  assert.match(got[1].body, /Likely to hurt State Bank of India/);
  assert.equal(compose(phone, { ...radar, sent: got.map((m) => m.key) }, prices, T + H).length, 0, "not twice");
  assert.equal(compose(phone, radar, prices, Date.parse("2026-12-16T20:00:00Z")).length, 0, "1:30 am");
  assert.equal(compose({ ...phone, stocks: [] }, radar, prices, T).length, 1, "a medium event about nobody's stock stays quiet");
  assert.ok(okEndpoint("https://fcm.googleapis.com/fcm/send/abc")); assert.ok(!okEndpoint("https://evil.example/fcm.googleapis.com/")); assert.ok(!okEndpoint("http://localhost/"));
});

test("news about a sister company is not this company's news", () => {
  const is = (sym, title) => about(findStock(sym))({ title, source: "P", url: "u", date: "" });
  assert.ok(!is("KIRLOSENG.NS", "Kirloskar Brothers Secures Rs. 3.66 bn Dangote Refinery Orders"));
  assert.ok(!is("KIRLOSENG.NS", "Kirloskar Pneumatic wins order"));
  assert.ok(is("KIRLOSENG.NS", "Kirloskar Oil Engines wins 192 MW order")); assert.ok(is("KIRLOSENG.NS", "KOEL to build new plant"));
  assert.ok(!is("HDFCBANK.NS", "HDFC Life premium grows")); assert.ok(is("HDFCBANK.NS", "HDFC Bank names new director")); assert.ok(is("HDFCBANK.NS", "HDFC Life and HDFC Bank sign pact"));
  assert.ok(!is("RELIANCE.NS", "Reliance Power gets relief")); assert.ok(is("RELIANCE.NS", "Reliance Industries to pay ₹16,371 crore")); assert.ok(is("RELIANCE.NS", "Reliance agrees gas dispute settlement"));
  assert.ok(!is("M&M.NS", "Mahindra Finance loans grow")); assert.ok(is("SBIN.NS", "SBI raises deposit rates")); assert.ok(!is("SBIN.NS", "SBI Life profit up"));
  assert.ok(!/"kirloskar"/.test(newsQuery(findStock("KIRLOSENG.NS"))));
});
