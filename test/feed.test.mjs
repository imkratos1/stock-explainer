import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { assemble, group, readTitle, relevant, stageOf, toEvent } from "../lib/feed.ts";
import { byGoal, byMoney, byQty, num } from "../lib/calc.ts";
import { DOES, GUIDE } from "../lib/companies.ts";
import { PARTNERS } from "../lib/drivers.ts";
import { INDUSTRIES } from "../lib/industries.ts";
import { causes, keeps, legs, months, rateDates, results } from "../lib/story.ts";
import { about } from "../lib/news.ts";
import { findStock } from "../lib/stocks.ts";
import { sectorsIn, stocksIn } from "../lib/resolve.ts";

// Real headlines collected on the evening of 16 Dec 2026.
const list = readFileSync(new URL("./data/heads-2026-12-16.tsv", import.meta.url), "utf8").trim().split("\n").map((l, i) => { const [d, source, title] = l.split("\t"); return { title, source, url: `u${i}`, date: `2026-${d}:00.000Z` }; });
const NOW = Date.parse("2026-12-16T14:00:00Z"), D = 86400;
const run = () => assemble(list.filter(relevant), [], NOW, async () => new Map());

test("each trade deal is its own story, with its own winners", async () => {
  const f = await run(), ids = f.events.map((e) => e.id);
  for (const id of ["trade-us-down", "trade-eu-down", "trade-canada-down"]) assert.ok(ids.includes(id), id);
  const us = f.events.find((e) => e.id === "trade-us-down"), eu = f.events.find((e) => e.id === "trade-eu-down");
  assert.ok(us.outlets >= 5); assert.equal(us.stage, "agreed");
  assert.ok(eu.hits.some((h) => h.who === "shoes" && h.strength === "strong")); assert.ok(eu.hits.some((h) => h.who === "auto" && h.way === "down"));
  assert.ok(!us.sources.some((s) => /Europe|four big/.test(s.title)));
  assert.equal(readTitle("US, EU, UK and Canada: How four big trade deals could redraw India's manufacturing map"), null);
  assert.equal(readTitle("India, US Strike US$500b Interim Trade Deal, Adding to New Delhi’s Major Pacts with Canada and the EU").id, "trade-us");
});
test("today's other stories are found and read correctly", async () => {
  const f = await run(), is = (id) => f.events.some((e) => e.id === id);
  for (const id of ["waiver-down", "cables-up", "rain-down", "inflation-up", "visa-up", "calls-up", "tariff-new-autoparts-up"]) assert.ok(is(id), id);
  assert.ok(!is("steel-up"), "a duty on data cables is not a metal story");
  const cables = f.events.find((e) => e.id === "cables-up"); assert.deepEqual(cables.hits.map((h) => h.who), ["cables"]);
  assert.ok(f.company.some((c) => c.symbol === "GAIL.NS")); assert.ok(f.company.some((c) => c.symbol === "MAHABANK.NS")); assert.ok(!f.company.some((c) => c.symbol === "KOTAKBANK.NS"), "a broker's report is not news about the bank");
  assert.ok(f.more.some((m) => /Expressway/.test(m.title)) && f.more.length >= 6);
  assert.ok(!f.more.some((m) => /IPL|Bangladesh|Pakistan/.test(m.title)));
});
test("news from elsewhere and empty talk stay out", () => {
  const ok = (title, source = "P") => relevant({ title, source, url: "u", date: "" });
  for (const [t, s] of [["Rupee edges up one paisa against US dollar in interbank trade", "UrduPoint"], ["Inflation Sticks At 3.6% To Give Bank Of England Food For Thought"], ["Oil prices fall to four-month low", "Business Recorder"]]) assert.ok(!ok(t, s), t);
  assert.ok(ok("Rupee drops to 92.11 per dollar on oil, dollar gains", "NewsBytes"));
});
test("stage comes from the words used", () => {
  assert.equal(stageOf("calls", ["India may see 12% telecom tariff hike"]), "talk"); assert.equal(stageOf("tariff", ["India, EU to sign free trade deal"]), "agreed"); assert.equal(stageOf("tariff", ["India, UK hold trade talks"]), "talk");
  assert.equal(stageOf("tariff", ["India-UK trade deal comes into force"]), "done"); assert.equal(stageOf("rain", ["Drought hits crops"]), "live");
});
test("when reports point both ways, only the larger side is shown", () => {
  const n = (title, source) => ({ title, source, url: title, date: "2026-12-16T10:00:00Z" });
  const g = group([n("Gold prices fall in India", "A"), n("Gold slips to new low", "B"), n("Gold prices rise in Delhi", "C")]);
  assert.equal(g.length, 1); assert.equal(toEvent(g[0]).way, "down");
});
test("oil is news only when its price has really moved", async () => {
  const h = [["Crude oil prices fall on supply", "Reuters"], ["Crude oil slides again", "NDTV"]].map(([title, source]) => ({ title, source, url: title, date: "2026-12-16T10:00:00Z" }));
  const at = (c) => async () => new Map([["BZ=F", { symbol: "BZ=F", price: c.at(-1), pct: 0, time: 0, close: c, timestamp: c.map((_, i) => NOW / 1000 - (c.length - i) * D) }]]);
  assert.equal((await assemble(h, [], NOW, at([80, 80, 80, 80, 80, 80, 80.1]))).events.length, 0);
  assert.equal((await assemble(h, [], NOW, at([80, 79, 78, 77, 76, 75, 74]))).events.length, 1);
});
test("every company and industry on screen has an explanation", () => {
  for (const [k, i] of Object.entries(INDUSTRIES)) { assert.ok(GUIDE[k], k); for (const s of i.stocks) assert.ok(DOES[s], s); }
  for (const p of Object.values(PARTNERS)) { assert.ok(p.side.gist); for (const e of p.side.effects) assert.ok(INDUSTRIES[e.who], e.who); }
  assert.deepEqual(sectorsIn("what could happen to bank shares?"), ["bank"]);
});

test("new average price", () => {
  const own = { qty: 200, avg: 1670 };
  const a = byQty(own, 1600, 100); assert.equal(a.avg.toFixed(2), "1646.67"); assert.equal(a.need.toFixed(2), "2.92"); assert.equal(a.invested, 494000);
  const m = byMoney(own, 1678.4, 100000); assert.equal(m.buy, 59); assert.equal(m.left.toFixed(2), "974.40"); assert.equal(m.avg.toFixed(2), "1671.91");
  const g = byGoal(own, 1500, 1600); assert.equal(g.buy, 140); assert.equal(g.avg, 1600);
  assert.match(byGoal(own, 1500, 1400), /between ₹1,500.00 and ₹1,670.00/); assert.match(byMoney(own, 1678, 500), /less than the price/); assert.match(byQty(own, 100, 1.5), /whole/);
  assert.equal(byMoney({ qty: 0, avg: 0 }, 100, 1000).avg, 100);
  assert.equal(num("₹ 1,67,000.50"), 167000.5); assert.ok(Number.isNaN(num("12a"))); assert.ok(Number.isNaN(num("")));
});
test("long rises and falls of the year", () => {
  const bars = [100, 104, 130, 200, 190, 150, 120, 118, 121].flatMap((c, i, a) => [0, 1, 2].map((k) => ({ t: (i * 3 + k) * D, c: c + ((a[i + 1] ?? c) - c) * k / 3 })));
  const l = legs(bars); assert.deepEqual(l.map((x) => Math.round(x.pct)), [100, -41]);
  assert.deepEqual(legs(Array.from({ length: 60 }, (_, i) => ({ t: i * D, c: 100 + (i % 3) }))), []);
});
test("past moves: the headline must fit the way the price went", () => {
  const n = (title) => ({ title, source: "P", url: title, date: "2026-11-05T08:00:00Z" });
  const fall = causes([n("Kirloskar Oil Engines shares tumble 11% after Q2 profit falls on higher metal costs"), n("Kirloskar Oil Engines wins 192 MW order")], -11.6);
  assert.equal(fall.picked.length, 1); assert.ok(fall.clear);
  const rise = causes([n("Kirloskar Oil Engines shares hit 20% upper circuit after 192 MW order"), n("Kirloskar Oil Engines Q1 profit falls 16%")], 20);
  assert.equal(rise.picked.length, 1); assert.match(rise.picked[0].title, /upper circuit/);
});
test("quarterly profit is compared with the same months a year before", () => {
  const r = results([{ end: "2025-09-30", profit: 162.46 }, { end: "2026-06-30", profit: 113 }, { end: "2026-09-30", profit: 131.47 }]);
  assert.equal(r[2].change.toFixed(0), "-19"); assert.equal(r[1].change, null);
});
test("dates ahead say how much they matter for this industry", () => {
  const next = [{ date: "2027-01-27T00:00:00Z", what: "US Federal Reserve rate decision", source: "s", url: "u" }, { date: "2027-02-14T00:00:00Z", what: "Last day to publish December quarter results (x)", source: "s", url: "u" }];
  const it = rateDates(next, ["it"], GUIDE.it, NOW), rail = rateDates(next, ["rail"], GUIDE.rail, NOW);
  assert.equal(it[0].impact, "High"); assert.ok(it.some((x) => /H-1B/.test(x.what))); assert.equal(rail[0].impact, "Medium"); assert.equal(rail.find((x) => /Budget/.test(x.what)).impact, "High");
  assert.equal(rail.at(-1).what, "December quarter results due by this day");
});

// Mistakes found on the live site, 16 Dec 2026.
test("the same word in another sense", () => {
  assert.equal(readTitle("Canada, Mexico turn to Brazil as Trump’s trade war reshapes the Americas"), null);
  assert.notEqual(readTitle("India's official gold imports fall 40% to $25 billion in seven months after import duty hike")?.key, "gold");
  assert.ok(!stocksIn("India's Defence Strength Powering National Security through Self-Reliance").length);
  assert.equal(stageOf("tariff", ["India, EU set to sign FTA", "India-EU FTA to come into force by June", "India, EU to sign free trade deal"]), "agreed");
  assert.equal(stageOf("heat", ["El Nino may last until May: IMD warns of heatwaves"]), "talk");
});
test("quarters are named by their months, counted from April", () => {
  assert.equal(months("Shares rally as Q3 profit soars 56%"), "Shares rally as October to December quarter profit soars 56%");
  assert.equal(months("Q2 FY27 net profit down 18% YoY"), "July to September quarter net profit down 18% from a year earlier");
});
test("a rewrite that drops the reason is thrown away", () => {
  const h = "Reliance shares fall 4% after Russian oil purchases come under US sanctions";
  assert.ok(!keeps("Reliance Industries shares fell.", h, "Reliance Industries")); assert.ok(keeps("US sanctions hit its purchases of Russian oil.", h, "Reliance Industries"));
  assert.ok(!keeps("SBI profit climbs.", "SBI shares jump 7% as Q3 profit climbs on strong loan growth and margins", "State Bank of India"));
});
test("expected is not the same as done", () => {
  assert.equal(stageOf("fed", ["Goldman Sachs brings forward Fed rate hike forecast to January", "Gold slips on Fed rate-hike bets", "Fed hikes rates"]), "talk");
  assert.equal(stageOf("rbi", ["SBI raises deposit rates after RBI hike", "RBI hikes repo rate to 6%"]), "done");
  assert.equal(readTitle("G20 Summit: PM Modi expresses solidarity With Xi Jinping after deadly earthquake in China"), null);
  const koel = about(findStock("KIRLOSENG.NS")); assert.ok(!koel({ title: "Nostalgia draws Koel Mallick to TV debut" })); assert.ok(koel({ title: "KOEL wins new order" }));
});
