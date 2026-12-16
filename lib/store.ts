import { get, put } from "@vercel/blob";
import { mkdir, readFile, writeFile } from "node:fs/promises";

/** Small private files: the last scan, the scorecard and the phones that asked for alerts. */
const hosted = () => !!(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);
const local = (name: string) => `${process.env.STATE_DIR ?? "/tmp/stock-explainer"}/${name.replace(/\//g, "_")}`;

export async function load<T>(name: string, fresh = false): Promise<{ value: T; tag?: string } | null> {
  if (!hosted()) { try { return { value: JSON.parse(await readFile(local(name), "utf8")) }; } catch { return null; } }
  const got = await get(name, { access: "private", useCache: !fresh });
  if (!got || got.statusCode !== 200) return null;
  return { value: JSON.parse(await new Response(got.stream).text()), tag: got.blob.etag };
}
/** With a tag, the write fails if someone else wrote in between, so no phone's request is lost. */
export async function save(name: string, value: unknown, tag?: string): Promise<void> {
  const body = JSON.stringify(value);
  if (!hosted()) { await mkdir(process.env.STATE_DIR ?? "/tmp/stock-explainer", { recursive: true }); return writeFile(local(name), body); }
  await put(name, body, { access: "private", allowOverwrite: true, contentType: "application/json", cacheControlMaxAge: 60, ...(tag ? { ifMatch: tag } : {}) });
}
export async function change<T>(name: string, empty: T, edit: (x: T) => T): Promise<T> {
  for (let i = 0; ; i++) {
    const old = await load<T>(name, true);
    const next = edit(old?.value ?? empty);
    try { await save(name, next, old?.tag); return next; } catch (e) { if (i >= 3) throw e; await new Promise((r) => setTimeout(r, 150 * (i + 1))); }
  }
}
