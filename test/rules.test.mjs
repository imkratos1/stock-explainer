import test from "node:test";
import assert from "node:assert/strict";
import { vet, numbersHold, givesReason, asksMeaning, asksAdvice, asksWhy, moverIn, proven, explains, reasonParts } from "../lib/check.ts";
import { moveOver, scopeOf, startDay, rsi } from "../lib/moves.ts";
import { fuzzy, stocksIn, sectorsIn } from "../lib/resolve.ts";
import { parseFilings, parseEvents, nseDate, resultsDeadline } from "../lib/filings.ts";
import { withoutAi } from "../lib/explain.ts";
import { about, fitsDay, newsQuery, usable } from "../lib/news.ts";
import { findStock } from "../lib/stocks.ts";

const T = Date.parse("2026-12-15T10:00:00Z"), D = 86400000;
const ev = [
  { id: "N1", kind: "news", title: "Acme shares fall 2.31% as orders slow", source: "Paper", url: "https://x/1", date: new Date(T - 3600000).toISOString() },
  { id: "F1", kind: "filing", title: "Order win", source: "NSE filing", url: "https://x/2", date: new Date(T + 3600000).toISOString() },
  { id: "N2", kind: "news", title: "Old story", source: "Paper", url: "https://x/3", date: new Date(T - 20 * D).toISOString() },
];
const windows = { day: [T - D, T], week: [T - 9 * D, T], month: [T - 34 * D, T], year: [T - 372 * D, T] };
const given = ev.map((e) => e.title).join("\n");
const run = (d) => vet([d], ev, given, { windows });

test("a sourced reason is kept and labelled by its source", () => {
  assert.equal(run({ period: "day", text: "Orders slowed and it fell 2.3%.", sources: ["N1"], stated: true })[0].label, "REPORTED");
  assert.equal(run({ period: "day", text: "Orders slowed.", sources: ["N1"], stated: false })[0].label, "LIKELY");
});
test("made-up claims are dropped", () => {
  assert.equal(run({ period: "day", text: "Orders slowed.", sources: [] }).length, 0);
  assert.equal(run({ period: "day", text: "Orders slowed.", sources: ["N9"] }).length, 0);
  assert.equal(run({ period: "day", text: "Profit fell 14%.", sources: ["N1"], stated: true }).length, 0);
  assert.equal(run({ period: "day", text: "You should buy this.", sources: ["N1"] }).length, 0);
  assert.equal(numbersHold("१४% गिरा", "fell 2.31%"), false);
});
test("a cause must fit the time of the move", () => {
  assert.equal(run({ period: "day", text: "It won an order.", sources: ["F1"] }).length, 0, "filed after the price");
  assert.equal(run({ period: "day", text: "Old news.", sources: ["N2"] }).length, 0);
  assert.equal(run({ period: "month", text: "Old news.", sources: ["N2"] }).length, 1);
});
test("without AI only headlines that state a reason are used", () => {
  assert.ok(givesReason("Acme shares slip as crude rises"));
  assert.ok(!givesReason("Acme opens new office"));
  assert.deepEqual(withoutAi(ev, windows, () => ({})).map((r) => r.text), ["Acme shares fall 2.31% as orders slow"]);
});

const at = (d) => Date.parse(`${d}T09:15:00+05:30`) / 1000;
// Real TCS closes, 15 Nov - 15 Dec 2026.
const tcs = { time: 1797329367, price: 2630, prevClose: 2614.5, bars: [["2026-11-13", 2405], ["2026-11-16", 2406.6], ["2026-12-07", 2667.1], ["2026-12-08", 2667.1], ["2026-12-09", 2693], ["2026-12-14", 2614.5], ["2026-12-15", 2630]].map(([d, c]) => ({ t: at(d), o: c, h: c, l: c, c, v: 1 })) };
test("returns match the price feed's own figure", () => {
  assert.equal(moveOver(tcs, "day").pct.toFixed(3), "0.593");
  assert.equal(moveOver(tcs, "week").fromDate, "2026-12-08");
  assert.equal(moveOver(tcs, "month").fromDate, "2026-11-13");
  assert.equal(moveOver(tcs, "year"), null, "no year of history, no year figure");
  assert.equal(startDay("2027-03-31", "month"), "2027-02-28");
});
test("stock, sector or market", () => {
  assert.equal(scopeOf(0.2, 0, 0), "flat");
  assert.equal(scopeOf(-3, -2.6, 0.4), "sector");
  assert.equal(scopeOf(-2, -2.1, -1.8), "market");
  assert.equal(scopeOf(-6, -2.2, -0.5), "partly");
  assert.equal(scopeOf(-4, 0.8, 0.2), "stock");
});
test("RSI is 100 when a price only rises", () => assert.equal(rsi(Array.from({ length: 60 }, (_, i) => ({ c: 100 + i }))), 100));

test("typos and nicknames find the right stock", () => {
  for (const [q, want] of [["relianse", "RELIANCE.NS"], ["infosis", "INFY.NS"], ["hdfc bnak", "HDFCBANK.NS"], ["tata moters", "TMPV.NS"], ["zomato", "ETERNAL.NS"], ["airtle", "BHARTIARTL.NS"], ["maruti suzki", "MARUTI.NS"], ["sbi", "SBIN.NS"]])
    assert.equal(fuzzy(q)[0]?.stock.symbol, want, q);
});
test("stocks and sectors inside a question", () => {
  assert.deepEqual(stocksIn("compare HDFC Bank and ICICI Bank").map((s) => s.symbol), ["HDFCBANK.NS", "ICICIBANK.NS"]);
  assert.deepEqual(stocksIn("is hdfc life better").map((s) => s.symbol), ["HDFCLIFE.NS"]);
  assert.deepEqual(sectorsIn("why did IT stocks fall today?"), ["it"]);
  assert.deepEqual(stocksIn("is it a good idea to ask"), []);
});

// Items copied from the live NSE feed, 15 Dec 2026.
const XML = `<rss><channel><item><title>Embassy Office Parks REIT</title><link>https://nsearchives.nseindia.in/corporate/EMBASSY_15122026092619_x.pdf</link><description>Embassy Office Parks REIT has informed the Exchange regarding 'Execution of the Hotel Management Agreement' |SUBJECT: Updates</description><pubDate>15-Dec-2026 09:26:30</pubDate></item><item><title>Nippon India ETF</title><link/><description>Net Asset Value |SUBJECT: Declaration of NAV</description><pubDate>15-Dec-2026 09:16:00</pubDate></item></channel></rss>`;
test("NSE feeds", () => {
  const f = parseFilings(XML);
  assert.equal(f.length, 1);
  assert.equal(f[0].symbol, "EMBASSY");
  assert.equal(f[0].text, "Execution of the Hotel Management Agreement");
  assert.equal(f[0].date, "2026-12-15T03:56:30.000Z");
  const e = parseEvents(`<item><title>Bosch Limited - Ex-Date: 23-Dec-2026</title><description>SERIES:EQ |PURPOSE:Face Value Split From Rs 10 To Rs 2 |FACE VALUE:10</description><pubDate>15-Dec-2026 06:12:07</pubDate></item>`, "action");
  assert.equal(e[0].name, "Bosch Limited");
  assert.match(e[0].what, /Split/);
  assert.equal(nseDate("rubbish"), null);
  assert.equal(resultsDeadline(new Date("2026-12-15")).date.slice(0, 10), "2027-02-14");
});

test("only questions about meaning can go without a source", () => {
  for (const q of ["what is a dividend?", "PE ratio ka matlab", "how does a buyback work"]) assert.ok(asksMeaning(q), q);
  for (const q of ["why did IT stocks fall today?", "what is happening with TCS", "what is the price of Infosys"]) assert.ok(!asksMeaning(q), q);
  const bad = [{ text: "It fell on visa fears.", sources: ["X9"] }];
  assert.equal(vet(bad, ev, given, { allowGeneral: true }).length, 0, "a wrong source is not the same as no source");
});

test("a reason must fit the direction of the move", () => {
  const d = [{ period: "day", text: "Orders slowed.", sources: ["N1"], stated: true }];
  assert.equal(vet(d, ev, given, { windows, moved: { day: 1.2 } }).length, 0);
  assert.equal(vet(d, ev, given, { windows, moved: { day: -2.31 } }).length, 1);
  assert.equal(withoutAi(ev, windows, () => ({ moved: 1 })).length, 0);
});

// Real headlines from the first live run, 16 Dec 2026.
test("headlines that state a cause, and ones that do not", () => {
  for (const t of ["IT, Reliance lead decline as Indian shares fall after US rate hike", "IT Stocks Decline: Wipro, Infosys, TCS Shares Fall As US Finalises H-1B Visa Wage Hike Rule",
    "Suzlon Energy shares sink 8% after Q2 results miss margin expectations", "HDFC Bank Stock Price Slips as Senior Executive Rakesh Singh Resigns After 15 Years Amid Leadership Changes",
    "TCS shares rise over 1% as company expands AI capabilities through Mistral tie-up"]) assert.ok(givesReason(t), t);
  for (const t of ["Why is market falling today? Sensex tumbles over 850 points, Nifty below 25,700. 4 key factors behind near", "Infosys Share Price Falls Over 2% Intraday While Wipro and TCS Lead Recovery in IT Stocks",
    "HDFC Bank shares slips 1% as early gains fade", "HDFC Bank shares shed early gains to close marginally lower on bourses", "TCS Share Price Falls Again as IT Stocks Face Selling Pressure",
    "Why IT Stocks Are Falling Today: Nifty IT Index Drops Over 2% in Early Trade as HCL Tech, Infosys and TCS Shares Slide", "Suzlon Energy Share Price Fall Streak after decline"]) assert.ok(!givesReason(t), t);
});
test("other companies, tips and promotional sites are left out", () => {
  const n = (title, source = "Paper") => ({ title, source, url: "https://x", date: "2026-12-16T05:00:00Z" });
  assert.ok(!usable(n("Tecsys (TSX:TCS) Stock Rises After Strong Outlook")));
  assert.ok(usable(n("TCS (NSE:TCS) shares fall after results")));
  assert.ok(!usable(n("Buy HDFC Bank Futures: SL 865 Tgt 883")));
  assert.ok(!usable(n("Reliance Industries Limited falls 21% amid tax and Jio concerns", "Multibagg AI")));
  assert.ok(!about(findStock("SUZLON.NS"))(n("Suzlon peer at 52-week low")));
  assert.match(newsQuery(findStock("SBIN.NS")), /"sbi"/);
});
test("a chart day only gets headlines from that day that fit the move", () => {
  const n = (title, date) => ({ title, source: "P", url: "u", date });
  assert.ok(!fitsDay(n("TCS Share Price Rises 2.59% on AI Launch", "2026-10-15T07:00:00Z"), "2026-10-13", 6.79), "two days later");
  assert.ok(!fitsDay(n("TCS Share Price Extends Fall", "2026-06-03T07:00:00Z"), "2026-06-02", 6.51), "wrong direction");
  assert.ok(fitsDay(n("TCS shares plunge as IT stocks sell off", "2026-06-03T07:00:00Z"), "2026-06-03", -8.39));
});

test("second live run: teasers, circular reasons and other companies' news", () => {
  for (const t of ["Union Bank, PNB, SBI, other PSU bank stocks drop up to 4% after record rally. Here’s why", "Market Update: Investors Lose Nearly Rs 6 Lakh Crore As Sensex Crashes 900 Points, Nifty Below 25,700",
    "Why IT Stocks are up Today: Nifty IT Surges Nearly 3% in Early Trade as Infosys, Tech Mahindra, TCS, and HCL Tech Lead Gains"]) assert.ok(!givesReason(t), t);
  for (const t of ["PNB, SBI, other PSU bank shares fall up to 4.5% as SC revises pension norms of retired govt bank officials", "RIL shares fall over 4% as windfall tax returns on fuel exports; ₹82,000 crore wiped off market value"]) assert.ok(givesReason(t), t);
  const sbi = about(findStock("SBIN.NS")), n = (title) => ({ title: moverIn(title), source: "P", url: "u", date: "2026-12-15" });
  assert.ok(!sbi(n("Vodafone Idea shares jump 3%, snap 5-day losing streak on SBI loan sanction report")));
  assert.ok(sbi(n("PNB, SBI, other PSU bank shares fall up to 4.5% as SC revises pension norms")));
  assert.ok(!usable({ title: "Reliance shares: Why Goldman Sachs sees 33% upside despite 15% crash", source: "P", url: "u", date: "" }));
});

// What the AI wrote on its first live run, 16 Dec 2026, against the headlines it cited.
test("a reason survives only if its headline gives that reason", () => {
  const opened = Date.parse("2026-12-16T09:00:00+05:30");
  const r = (text, titles, date = "2026-12-16T08:00:00Z") => ({ text, label: "REPORTED", sources: [titles].flat().map((title, i) => ({ id: `N${i}`, kind: "news", title, source: "P", url: "u", date })) });
  const bad = [
    ["HDFC Bank HDFCBANK", 0.55, r("HDFC Bank rose after the company announced a new board member and an ESOP grant, which investors welcomed.", ["HDFC Bank Appoints Former World Bank CFO Anshula Kant and Two Others to Its Board", "HDFC Bank Limited Reports Grant of Equity Stock Options and Restricted Stock Units"])],
    ["Nestle India", 2.03, r("Nestle India climbed after it reported strong Q3 earnings.", "Power Grid, Nestle, Tata Consumer Products Q3 Results Today — Earnings Estimates")],
    ["Tata Steel", 1.41, r("Tata Steel shares edged up after the NCLT approved its merger with Neelachal Ispat.", "Tata Steel Gets NCLT Approval for Neelachal Ispat Merger, Shares Edge Lower")],
    ["Max Healthcare", 0.92, r("Max Healthcare shares rose when the NCLT hearing on its Kalinga Hospital petition was adjourned.", "Max Healthcare Says NCLT Hearing in Kalinga Hospital Petitions Adjourned")],
    ["TCS", -2, r("IT stocks fell because investors were selling after news that Accenture will report its results tomorrow.", "Accenture Q1 Results Tomorrow as Infosys, TCS and Other IT Stocks Face Selling Pressure")],
    ["Sun Pharmaceutical Sun Pharma", 2.04, r("Sun Pharmaceutical rose after news of its deal with Organon, boosting its share price.", ["Sun Pharma market cap nears ₹5 trillion; stock hits new high, gains 2%", "Sun Pharma Completes Organon Deal, Enters Global Top 25"])],
  ];
  for (const [names, moved, x] of bad) assert.equal(proven(x, { names, moved, opened }), null, x.text);

  const drought = "Drought Worries Sink PSU Banks 4% | Nifty, Sensex Slide 1% As IT Stocks Bleed | Closing Bell";
  const good = proven(r("Drought worries hit PSU banks, pushing SBI down about 4%.", drought, "2026-12-16T10:39:59Z"), { names: "State Bank of India SBI", moved: -4.06, opened });
  assert.equal(good.text, "Drought worries hit PSU banks, pushing SBI down about 4%.");
  const duty = proven(r("A government export duty on fuel caused a drop in the share price.", "RIL share price tumbles 4%; govt's export duty on fuel spooks investors"), { names: "Reliance Industries RIL", moved: -19 });
  assert.match(duty.text, /^A government export duty/);
  // Words the headline does not contain: the headline is shown instead.
  const padded = proven(r("Drought worries sank PSU banks on strong selling and weak investor confidence.", drought, "2026-12-16T10:39:59Z"), { names: "SBI", moved: -4, opened });
  assert.equal(padded.text, drought);
  // A source that does not support the sentence is not listed under it.
  const two = proven(r("PSU bank stocks fell because of drought worries.", [drought, "Sensex plunges over 750 points, Nifty slips below 25,750 amid global market weakness"], "2026-12-16T10:39:59Z"), { names: "Nifty Sensex", moved: -0.9, opened });
  assert.equal(two.sources.length, 1);
});
test("a report about yesterday's close is not a reason for today", () => {
  const opened = Date.parse("2026-12-16T09:00:00+05:30");
  const e = (title, date) => ({ id: "M1", kind: "news", title, source: "P", url: "u", date });
  assert.ok(!explains(e("Stock markets end lower on elevated domestic inflation, weak global trends", "2026-12-16T04:34:21Z"), { moved: -0.9, opened }));
  assert.ok(explains(e("Stock markets end lower on elevated domestic inflation, weak global trends", "2026-12-16T10:34:21Z"), { moved: -0.9, opened }));
  assert.ok(explains(e("Sensex and Nifty Open Lower Amid Weak Global Cues", "2026-12-16T06:44:34Z"), { moved: -0.9, opened }));
});
test("advice and why questions are recognised", () => {
  for (const q of ["should I buy Reliance?", "is it a good time to sell TCS", "kya Reliance khareedna chahiye", "क्या रिलायंस खरीदें"]) assert.ok(asksAdvice(q), q);
  for (const q of ["why are FIIs selling", "what is a buyback", "compare HDFC Bank and ICICI Bank"]) assert.ok(!asksAdvice(q), q);
  for (const q of ["why did SBI fall", "SBI ka share aaj kyun gira?"]) assert.ok(asksWhy(q), q);
});

test("what fell is not why it fell", () => {
  for (const t of ["Sensex, Nifty tumble as PSU banks and IT stocks drag markets lower", "Sensex Sheds 923 Points, Nifty Falls Below 25,700 As IT, PSU Banks Lead Sell-off", "Metal Stocks Crash: JSW Steel, Vedanta, Tata Steel, Hindustan Zinc Fall Up to 5% as Nifty Metal Index Slumps",
    "TCS Share Price Extends Fall After Hitting Over Six-year Low As IT Stocks Decline; Tech Mahindra Defies Rout"]) assert.ok(!givesReason(t), t);
  for (const t of ["IT stocks crash on revenue fears amid US’ high-interest rate environment", "Sensex plunges 923 points, Nifty falls 234 amid global risk aversion; IT stocks drag"]) assert.ok(givesReason(t), t);
  assert.deepEqual(reasonParts("Drought Worries Sink PSU Banks 4% | Nifty, Sensex Slide 1% As IT Stocks Bleed | Closing Bell"), ["Drought Worries Sink PSU Banks 4%"]);
});
