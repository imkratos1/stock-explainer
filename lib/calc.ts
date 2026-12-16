/** The average-price sums. Runs on the phone; nothing is sent anywhere. Brokerage and taxes are left out. */
export type Own = { qty: number; avg: number };
export type Result = { buy: number; spend: number; left: number; qty: number; avg: number; invested: number; worth: number; gain: number; gainPct: number; /** Percent the price has to rise to reach the new average; 0 when already above it. */ need: number };
const done = (own: Own, price: number, buy: number, money = buy * price): Result => {
  const qty = own.qty + buy, invested = own.qty * own.avg + buy * price, avg = invested / qty, worth = qty * price;
  return { buy, spend: buy * price, left: Math.max(0, money - buy * price), qty, avg, invested, worth, gain: worth - invested, gainPct: (worth / invested - 1) * 100, need: Math.max(0, (avg / price - 1) * 100) };
};
export const byMoney = (own: Own, price: number, money: number): Result | string => {
  const buy = Math.floor(money / price + 1e-9);
  return buy < 1 ? "That is less than the price of one share." : done(own, price, buy, money);
};
export const byQty = (own: Own, price: number, qty: number): Result | string => (!Number.isInteger(qty) || qty < 1 ? "Type a whole number of shares." : done(own, price, qty));
export function byGoal(own: Own, price: number, goal: number): Result | string {
  if (!own.qty) return "This needs shares you already own.";
  if (Math.abs(goal - own.avg) < 0.005) return "That is already your average.";
  const low = Math.min(price, own.avg), high = Math.max(price, own.avg);
  if (goal <= low || goal >= high) return `Buying at this price can only bring your average to somewhere between ${inr(low)} and ${inr(high)}.`;
  return done(own, price, Math.ceil((own.qty * (own.avg - goal)) / (goal - price) - 1e-9));
}
export const inr = (n: number, d = 2) => "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d });
/** "1,670" and "₹ 1670.50" are both fine. */
export const num = (s: string) => { const t = s.replace(/[₹,\s]/g, ""); return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN; };
