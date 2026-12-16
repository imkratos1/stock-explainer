// Adds today's filings to the `data` branch, one small file per company.
// Run by .github/workflows/filings.yml. Usage: node save-filings.mjs <site> <folder>
import { mkdir, readFile, writeFile } from "node:fs/promises";
const [site, dir] = process.argv.slice(2);
if (!/^https:\/\//.test(site ?? "")) throw new Error("Set the SITE_URL repository variable to the app's address.");
const read = (f) => readFile(f, "utf8").then(JSON.parse).catch((e) => { if (e.code === "ENOENT") return []; throw e; });

const res = await fetch(`${site.replace(/\/$/, "")}/api/filings`);
if (!res.ok) throw new Error(`The app answered ${res.status}`);
const { filings, events } = await res.json();
// The same visit also scans the news and sends any alerts.
await fetch(`${site.replace(/\/$/, "")}/api/scan`).then(async (r) => console.log("scan", r.status, (await r.text()).slice(0, 300)), (e) => console.warn("scan failed:", e.message));
await mkdir(`${dir}/filings`, { recursive: true });

const bySymbol = Map.groupBy(filings, (f) => f.symbol);
const cutoff = new Date(Date.now() - 400 * 86400000).toISOString();
for (const [symbol, list] of bySymbol) {
  const file = `${dir}/filings/${symbol.replace(/[^A-Za-z0-9&-]/g, "_")}.json`;
  const all = new Map([...(await read(file)), ...list].map((f) => [f.url, f]));
  await writeFile(file, JSON.stringify([...all.values()].filter((f) => f.date > cutoff).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 80)) + "\n");
}
const today = new Date(Date.now() - 86400000).toISOString();
const ahead = new Map([...(await read(`${dir}/events.json`)), ...events].map((e) => [`${e.name}|${e.date}|${e.what}`, e]));
await writeFile(`${dir}/events.json`, JSON.stringify([...ahead.values()].filter((e) => e.date > today).sort((a, b) => a.date.localeCompare(b.date))) + "\n");
console.log(`${filings.length} filings from ${bySymbol.size} companies, ${events.length} dates`);
