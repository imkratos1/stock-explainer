"use client";
import { useEffect, useState } from "react";
import { byGoal, byMoney, byQty, inr, num, type Result } from "@/lib/calc.ts";
import type { Choice } from "@/lib/resolve.ts";
import type { Facts } from "@/lib/types.ts";
import { tone } from "./bits";
import { CheckView } from "./CheckView";
import { useHoldings } from "./holdings";

type Mode = "money" | "qty" | "goal";
const MODES: [Mode, string, string][] = [["money", "Invest an amount", "How much more to invest (₹)"], ["qty", "Buy some shares", "How many more shares"], ["goal", "Reach an average", "The average you want (₹)"]];
export function CalcView({ pick, setPick }: { pick: Choice | null; setPick: (c: Choice | null) => void }) {
  const [part, setPart] = useState<"avg" | "check">("avg");
  return (
    <>
      <div className="switch" role="group" aria-label="Which tool">{([["avg", "New average price"], ["check", "Check before you buy"]] as const).map(([k, t]) => <button key={k} aria-pressed={part === k} onClick={() => setPart(k)}>{t}</button>)}</div>
      {part === "avg" ? <Average pick={pick} setPick={setPick} /> : <CheckView />}
    </>
  );
}
function Average({ pick, setPick }: { pick: Choice | null; setPick: (c: Choice | null) => void }) {
  const [held] = useHoldings(), [qty, setQty] = useState(""), [avg, setAvg] = useState(""), [price, setPrice] = useState(""), [more, setMore] = useState<Record<Mode, string>>({ money: "", qty: "", goal: "" }), [mode, setMode] = useState<Mode>("money"), [live, setLive] = useState("");
  const own = held.find((h) => h.symbol === pick?.symbol);
  // Choosing one of your shares fills in what you own and fetches its price now.
  useEffect(() => {
    if (!pick || !own) return;
    setQty(String(own.qty)); setAvg(String(own.avg)); setPrice(own.price ? String(own.price) : ""); setLive("Getting the price");
    let on = true;
    fetch(`/api/stock?symbol=${encodeURIComponent(pick.symbol)}`).then((r) => (r.ok ? r.json() : null)).then((f: Facts | null) => { if (!on) return; if (f?.price) { setPrice(String(f.price)); setLive("Price filled in for you. Change it if you will buy at another price."); } else setLive("The price did not load. Type it from your broker app."); }, () => on && setLive("The price did not load. Type it from your broker app."));
    return () => { on = false; };
  }, [pick?.symbol, !!own]); // eslint-disable-line react-hooks/exhaustive-deps
  const q = qty.trim() ? num(qty) : 0, a = num(avg), p = num(price), m = num(more[mode]);
  const bad = qty.trim() && (!Number.isInteger(q) || q < 0) ? "Shares you own should be a whole number." : avg.trim() && !(a > 0) ? "Check the average price." : price.trim() && !(p > 0) ? "Check the share price." : more[mode].trim() && !(m > 0) ? "Check the last box." : "";
  const ready = !bad && p > 0 && m > 0 && (q === 0 || a > 0), base = { qty: q || 0, avg: q ? a : 0 };
  const r: Result | string | null = ready ? (mode === "money" ? byMoney(base, p, m) : mode === "qty" ? byQty(base, p, m) : byGoal(base, p, m)) : null;
  return (
    <section>
      <p className="lead">See what happens to your average price if you buy more.</p>
      {held.length > 0 && <div className="chips" role="group" aria-label="Your shares">{held.map((h) => <button key={h.symbol} aria-pressed={pick?.symbol === h.symbol} onClick={() => setPick({ symbol: h.symbol, name: h.name })}>{h.name}</button>)}<button aria-pressed={!own} onClick={() => { setPick(null); setQty(""); setAvg(""); setPrice(""); setLive(""); }}>Another share</button></div>}
      <div className="card form">
        <div className="two"><label>Shares you own<input value={qty} onChange={(e) => setQty(e.target.value)} inputMode="numeric" placeholder="200" autoComplete="off" /></label><label>Your average (₹)<input value={avg} onChange={(e) => setAvg(e.target.value)} inputMode="decimal" placeholder="1670" autoComplete="off" /></label></div>
        <label>Price you will buy at (₹)<input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" placeholder="Today's share price" autoComplete="off" /></label>
        {live && <p className="small" role="status">{live}</p>}
        <fieldset><legend>What do you want to do?</legend><div className="modes">{MODES.map(([k, t]) => <button type="button" key={k} aria-pressed={mode === k} onClick={() => setMode(k)}>{t}</button>)}</div></fieldset>
        <label>{MODES.find((x) => x[0] === mode)![2]}<input value={more[mode]} onChange={(e) => setMore({ ...more, [mode]: e.target.value })} inputMode="decimal" autoComplete="off" /></label>
        {bad && <p className="warn" role="alert">{bad}</p>}
      </div>
      <div className="answer-box" aria-live="polite">
        {r == null ? <p className="none">Fill in the boxes and the answer appears here.</p> : typeof r === "string" ? <p>{r}</p> : <>
          <p>Your new average</p><b className="big">{inr(r.avg)}</b>
          {base.qty > 0 && <p>{Math.abs(r.avg - base.avg) < 0.005 ? "The same as before." : <><span>{r.avg < base.avg ? "Down" : "Up"} {inr(Math.abs(r.avg - base.avg))} from {inr(base.avg)}.</span></>}</p>}
          <dl><div><dt>You buy</dt><dd>{r.buy.toLocaleString("en-IN")} shares for {inr(r.spend)}</dd></div>{r.left >= 1 && mode === "money" && <div><dt>Money left over</dt><dd>{inr(r.left)}</dd></div>}<div><dt>You will own</dt><dd>{r.qty.toLocaleString("en-IN")} shares</dd></div><div><dt>Total money put in</dt><dd>{inr(r.invested)}</dd></div><div><dt>Worth at this price</dt><dd>{inr(r.worth)}</dd></div><div><dt>{r.gain >= 0 ? "Profit" : "Loss"} at this price</dt><dd className={tone(r.gain)}>{inr(Math.abs(r.gain))} ({Math.abs(r.gainPct).toFixed(1)}%)</dd></div></dl>
          {r.need > 0.005 && <p>The price has to rise <b>{r.need.toFixed(1)}%</b> for you to get your money back.</p>}
          {base.qty > 0 && p < base.avg && <p className="small">A lower average does not make the share safer. You also have more money in it if it keeps falling.</p>}
        </>}
      </div>
      <p className="foot-note">Brokerage and taxes are not included. Nothing you type here leaves this phone.</p>
    </section>
  );
}
