"use client";
import { useState } from "react";
import { check, type Flag, type Idea } from "@/lib/checklist.ts";
import type { Signs } from "@/lib/outlook.ts";
import type { Choice } from "@/lib/resolve.ts";
import { rupees, stamp } from "@/lib/text.ts";
import { Pick, find } from "./Pick";
import { useHoldings } from "./holdings";

export const Flags = ({ list }: { list: Flag[] }) => <ul className="flags">{list.map((f) => <li key={f.title} className={f.level}><b>{f.title}</b><p>{f.text}</p></li>)}</ul>;
const IDEAS: [Exclude<Idea, null>, string][] = [["tip", "Someone told me"], ["rising", "The price is rising"], ["studied", "I studied the company"]];
export function CheckView() {
  const [held] = useHoldings();
  const [name, setName] = useState(""), [amount, setAmount] = useState(""), [idea, setIdea] = useState<Idea>(null), [busy, setBusy] = useState(false), [note, setNote] = useState("");
  const [got, setGot] = useState<{ x: Signs; others: Choice[]; amount: number; idea: Idea } | null>(null);
  const run = async (c?: Choice) => {
    const a = Number(amount.replace(/[₹,\s]/g, "")); setNote("");
    if (!c && !name.trim()) return setNote("Type the company name.");
    if (!(a > 0)) return setNote("Type how much money you plan to put in.");
    setBusy(true); setGot(null);
    try { const s = c ? { ...c, others: [] as Choice[] } : await find(name); setName(s.name); const r = await fetch(`/api/signs?symbol=${encodeURIComponent(s.symbol)}`), x = await r.json(); if (!r.ok) throw new Error(x.error); setGot({ x, others: s.others, amount: a, idea }); }
    catch (e) { setNote((e as Error).message); } finally { setBusy(false); }
  };
  const out = got && check(got.x, got.amount, held, got.idea);
  const stops = out?.flags.filter((f) => f.level === "stop").length ?? 0;
  return (
    <section className="checkbox" id="check">
      <p className="lead">Thinking of buying a share? This looks for common mistakes first.</p>
      <form className="card form" onSubmit={(e) => { e.preventDefault(); run(); }}>
        <Pick value={name} set={setName} />
        <label>Money you plan to put in (₹)<input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="numeric" autoComplete="off" /></label>
        <fieldset><legend>Why this one?</legend>{IDEAS.map(([k, t]) => <button type="button" key={k} aria-pressed={idea === k} onClick={() => setIdea(idea === k ? null : k)}>{t}</button>)}</fieldset>
        {note && <p className="warn" role="alert">{note}</p>}
        <button className="main" disabled={busy}>{busy ? "Checking" : "Check it"}</button>
      </form>
      {got && out && <div className="result" role="status">
        <h3>{got.x.name}: {out.flags.length === 0 ? "no common warning signs" : stops ? `stop and think: ${out.flags.length} warning${out.flags.length > 1 ? "s" : ""}` : `${out.flags.length} thing${out.flags.length > 1 ? "s" : ""} to look at first`}</h3>
        {got.others.length > 0 && <p className="small">Not the one you meant? {got.others.slice(0, 3).map((o) => <span key={o.symbol}><button className="link" onClick={() => run(o)}>{o.name}</button> </span>)}</p>}
        {out.worst && <p className="worst">{out.worst}</p>}
        <Flags list={out.flags} />
        <p className="small">{out.flags.length === 0 ? "That does not make it a good buy. It only means these checks found nothing. " : ""}Price {rupees(got.x.price)}, {stamp(got.x.asOf)}. These are fixed checks, not advice.</p>
      </div>}
    </section>
  );
}
