export const norm = (s: string) =>
  s.toLowerCase().replace(/&/g, " and ").replace(/['’.]/g, "").replace(/[^a-z0-9ऀ-ॿ]+/g, " ").trim();

/** Company name without the legal tail, for matching filings and headlines. */
export const coreName = (s: string) =>
  norm(s).replace(/\b(limited|ltd|the|company|co|corporation|corp)\b/g, " ").replace(/\s+/g, " ").trim();

/** Edit distance that counts swapped neighbours as one mistake. */
export function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}
export const typoLimit = (len: number) => (len < 4 ? 0 : len < 8 ? 1 : 2);

const TZ = "Asia/Kolkata";
export const day = (d: Date | string | number) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: TZ }).format(new Date(d)).replace("Sept", "Sep");
export const time = (d: Date | string | number) =>
  new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: TZ }).format(new Date(d)).toLowerCase();
export const stamp = (d: Date | string | number) => `${day(d)}, ${time(d)}`;
/** Calendar day in India, as YYYY-MM-DD. */
export const istDay = (d: Date | string | number) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(d));

export const rupees = (n: number) => "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const pct = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(2)}%`;
export const upDown = (n: number) => (n > 0 ? `rose ${n.toFixed(2)}%` : n < 0 ? `fell ${Math.abs(n).toFixed(2)}%` : "did not change");
