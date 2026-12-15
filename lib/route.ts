import { cached, noStore } from "./http.ts";

export const SYMBOL = /^[A-Z0-9&.^-]{1,24}\.(NS|BO)$/;
/** One shape for every endpoint: data, or a plain sentence the page can show. */
export async function reply<T>(work: () => Promise<T>, seconds: (x: T) => number, sorry: string): Promise<Response> {
  try {
    const x = await work();
    const s = seconds(x);
    return Response.json(x, { headers: s ? cached(s) : noStore });
  } catch (e) {
    console.error("[route]", e instanceof Error ? e.message : e);
    return Response.json({ error: sorry }, { status: 502, headers: noStore });
  }
}
export const badSymbol = () => Response.json({ error: "We do not know that stock code." }, { status: 400, headers: noStore });
