import type { Signs } from "./outlook.ts";

/** Runs on the phone: the amounts a person types never leave it. */
export type Holding = { symbol: string; name: string; qty: number; avg: number; industries?: string[]; price?: number };
export type Flag = { level: "stop" | "care"; title: string; text: string };
export type Idea = "tip" | "rising" | "studied" | null;
const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
const n0 = (x: number) => Math.abs(x).toFixed(0);

export function check(x: Signs, amount: number, held: Holding[], idea: Idea, now = Date.now()): { flags: Flag[]; worst: string | null } {
  const flags: Flag[] = [], add = (level: Flag["level"], title: string, text: string) => flags.push({ level, title, text });
  const value = (h: Holding) => h.qty * (h.price ?? h.avg);
  const total = held.reduce((a, h) => a + value(h), 0) + amount;
  const same = held.find((h) => h.symbol === x.symbol), mine = same ? value(same) : 0;
  if (idea === "tip") add("stop", "The idea came from a tip", "People who send tips often own the share already and want others to push the price up. Find your own reason first. If you cannot say it in one sentence, that is a warning.");
  if (amount > 0 && held.length > 0) {
    const share = ((mine + amount) / total) * 100;
    if (share > 25) add("stop", `Too much in one company: ${n0(share)}% of your money`, `If it falls badly, your whole savings feel it. Many careful investors keep one company under about 10% to 15%.`);
    const inds = x.industries.map((i) => i.key), group = held.filter((h) => h.symbol !== x.symbol && h.industries?.some((i) => inds.includes(i)));
    const gshare = ((group.reduce((a, h) => a + value(h), 0) + mine + amount) / total) * 100;
    if (group.length && gshare > 40) add("care", `${n0(gshare)}% of your money would be in one industry`, `${x.industries[0].name} often fall together, so ${group.map((h) => h.name).slice(0, 2).join(" and ")} would not protect you.`);
  }
  if (same && x.price < same.avg) add("care", "You already hold this at a loss", `Buying more lowers your average, but it also puts more money at risk in a share that is falling. Ask what has changed for the better since you first bought.`);
  if ((x.week ?? 0) >= 10 || (x.month ?? 0) >= 20) add("stop", `You would be buying after a big rise`, `It is up ${(x.week ?? 0) >= 10 ? `${n0(x.week!)}% in a week` : `${n0(x.month!)}% in a month`}. People who buy in a rush after a jump often pay the highest price.`);
  else if (idea === "rising") add("care", "A rising price is not a reason by itself", "Check what is behind it. Prices that rise without news often come back down.");
  if ((x.month ?? 0) <= -12 && x.below200) add("care", `It is still falling: down ${n0(x.month!)}% in a month`, "A lower price is not always a bargain. Falling shares can keep falling.");
  if (x.results && Date.parse(x.results) - now < 15 * 86400000 && Date.parse(x.results) > now - 86400000) add("care", "A company meeting or results are days away", "The price can jump or drop sharply on that day. Buying just before is a guess.");
  if (x.hurt.length) add("care", "Current news may hurt it", x.hurt.slice(0, 2).join(". ").replace(/\.\./g, ".") + ".");
  if (x.loss) add("stop", "The company is losing money", "It made a loss last year. Know how it plans to make a profit before you buy.");
  else if (x.growth != null && x.growth <= -20) add("care", `Profit fell ${n0(x.growth)}% last year`, "Find out why before you buy.");
  if (x.debt != null && x.debt > 2) add("care", "It owes a lot of money", `It has about ₹${n0(x.debt * 100)} of debt for every ₹100 its owners put in. Debt hurts most when business is slow.`);
  if (x.pe != null && x.pe > 60) add("care", "The price is very high for what it earns", `You would pay ₹${n0(x.pe)} for every ₹1 of last year's profit. If growth slows, such shares can fall hard.`);
  if (x.turnover > 0 && (x.turnover < 2e7 || amount > x.turnover * 0.01)) add(x.turnover < 5e6 ? "stop" : "care", "Few people trade this share", "When you want to sell, there may be no buyer at a fair price.");
  if (x.price < 20 || (x.cap != null && x.cap < 5e9)) add("stop", "Very small or very cheap share", "Such prices are easier for a few people to push up and down.");
  const worst = x.worst && amount > 0 ? `In the past year it fell as much as ${n0(x.worst.pct)}% from a high. The same fall would turn ${inr(amount)} into ${inr(amount * (1 + x.worst.pct / 100))}, a loss of ${inr(-amount * x.worst.pct / 100)}.` : null;
  return { flags: flags.sort((a, b) => Number(b.level === "stop") - Number(a.level === "stop")), worst };
}

/** Mistakes in what a person already holds. */
export function health(held: Holding[], names: Record<string, string>): Flag[] {
  const value = (h: Holding) => h.qty * (h.price ?? h.avg), total = held.reduce((a, h) => a + value(h), 0), out: Flag[] = [];
  if (held.length < 2 || !total) return out;
  const top = [...held].sort((a, b) => value(b) - value(a))[0], share = (value(top) / total) * 100;
  if (share > 35) out.push({ level: "care", title: `${n0(share)}% of your money is in ${top.name}`, text: "One bad day there affects most of what you have." });
  const by = new Map<string, number>(); for (const h of held) for (const i of h.industries?.slice(0, 1) ?? []) by.set(i, (by.get(i) ?? 0) + value(h));
  const [ind, v] = [...by].sort((a, b) => b[1] - a[1])[0] ?? [];
  if (ind && held.filter((h) => h.industries?.[0] === ind).length > 1 && (v! / total) * 100 > 45) out.push({ level: "care", title: `${n0((v! / total) * 100)}% of your money is in one industry`, text: `${names[ind] ?? "These companies"} often rise and fall together.` });
  return out;
}
