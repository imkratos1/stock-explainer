"use client";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

const TERMS: [RegExp, string, string][] = [
  [/\bNIFTY 50\b|\bNifty 50\b|\bNIFTY\b/, "NIFTY 50", "The 50 biggest companies on the NSE, measured together. People use it as shorthand for “the market”."],
  [/\bSENSEX\b|\bSensex\b/, "SENSEX", "30 large companies on the BSE, measured together. It usually moves like the NIFTY 50."],
  [/\bNifty (IT|Bank|PSU Bank|Financial Services|Auto|Pharma|FMCG|Metal|Realty|Energy|Infrastructure)\b/, "Sector index", "The main companies of one industry, measured together. It shows whether a whole industry moved or just one company."],
  [/\bFIIs?\b|\bFPIs?\b/, "FII / FPI", "Large foreign investors, such as overseas funds. When they buy or sell a lot, prices across the market can move."],
  [/\bDIIs?\b/, "DII", "Large Indian investors, such as mutual funds and insurance companies."],
  [/\brepo rate\b/i, "Repo rate", "The interest rate at which the RBI lends to banks. When it changes, loans and deposits usually get dearer or cheaper too."],
  [/\bRBI\b/, "RBI", "The Reserve Bank of India, which sets interest rates and looks after the rupee."],
  [/\bSEBI\b/, "SEBI", "The government body that makes and enforces the rules of the stock market."],
  [/\bex-date\b|\bex-dividend\b/i, "Ex-date", "You must own the share before this day to get the dividend or bonus. The price often drops a little on this day for that reason."],
  [/\bdividend\b/i, "Dividend", "Part of the company’s profit, paid in cash to people who own its shares."],
  [/\bbuyback\b/i, "Buyback", "The company buys its own shares back from investors."],
  [/\bblock deals?\b|\bbulk deals?\b/i, "Bulk and block deals", "Very large trades, usually by big investors, which the exchange makes public."],
  [/\bpledge[ds]?\b/i, "Pledged shares", "The owners have used their shares as security for a loan. If they cannot repay, the lender can sell the shares."],
  [/\bbond yield\b|\bUS yields?\b/i, "Bond yield", "The return from lending to a government. When US yields rise, big investors may move money out of Indian shares."],
  [/\bcrude( oil)?\b/i, "Crude oil", "Unrefined oil. India imports most of what it uses, so a higher price raises costs for many companies."],
  [/\bquarter results\b|\bquarterly results\b/i, "Quarterly results", "The company’s sales and profit for three months, published four times a year."],
];
export const LABELS: Record<string, [string, string]> = {
  CONFIRMED: ["Confirmed", "The event is in an official company filing. The filing proves it happened. It does not prove this is what moved the price."],
  REPORTED: ["Reported", "A news report gives this as the reason. Open the link to read it."],
  LIKELY: ["Likely", "Our reading of the sources linked here. No source says outright that this caused the move."],
  DATA: ["Figures", "These figures come straight from the market data linked here."],
  GENERAL: ["General explanation", "A general explanation written by AI, with no source to check. Treat it as background."],
};

const Ctx = createContext<(title: string, text: string) => void>(() => {});
export const useExplain = () => useContext(Ctx);

export function Explainer({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<{ title: string; text: string } | null>(null);
  const close = useRef<HTMLButtonElement>(null), back = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!open) return;
    close.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && shut();
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [open]);
  const shut = () => { setOpen(null); back.current?.focus(); };
  return (
    <Ctx.Provider value={(title, text) => { back.current = document.activeElement as HTMLElement; setOpen({ title, text }); }}>
      {children}
      {open && <div className="sheet" role="dialog" aria-label={open.title}><div><b>{open.title}</b><p>{open.text}</p><button ref={close} onClick={shut}>Close</button></div></div>}
    </Ctx.Provider>
  );
}

/** Text where each market term can be tapped for a plain explanation. */
export function Plain({ children: text }: { children: string }) {
  const explain = useExplain();
  const used = new Set<string>();
  const split = (s: string): ReactNode[] => {
    let first: { at: number; len: number; t: (typeof TERMS)[number] } | null = null;
    for (const t of TERMS) {
      const m = used.has(t[1]) ? null : s.match(t[0]);
      if (m && (!first || m.index! < first.at || (m.index === first.at && m[0].length > first.len))) first = { at: m.index!, len: m[0].length, t };
    }
    if (!first) return [s];
    const { at, len, t } = first;
    used.add(t[1]);
    return [s.slice(0, at), <button key={t[1]} className="term" onClick={() => explain(t[1], t[2])}>{s.slice(at, at + len)}</button>, ...split(s.slice(at + len))];
  };
  return <>{split(text)}</>;
}
