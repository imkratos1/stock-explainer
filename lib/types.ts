export type Period = "day" | "week" | "month" | "year";
export const PERIODS: Period[] = ["day", "week", "month", "year"];

export type Bar = { t: number; o: number; h: number; l: number; c: number; v: number };
export type Series = {
  symbol: string; name: string; exchange: string;
  price: number; time: number; prevClose: number | null;
  open: boolean; high52: number | null; low52: number | null;
  bars: Bar[];
};

export type Move = { pct: number; from: number; fromDate: string };
export type MoveRow = { period: Period; stock: Move | null; sector: number | null; nifty: number | null };
export type Scope = "flat" | "stock" | "partly" | "sector" | "market";

export type Stock = { symbol: string; name: string; aliases: string[]; sector: string | null; nifty50: boolean };

export type Evidence = { id: string; kind: "news" | "filing" | "data"; title: string; source: string; url: string; date: string };
export type Label = "CONFIRMED" | "REPORTED" | "LIKELY" | "DATA" | "GENERAL";
export type Reason = { period?: Period; text: string; label: Label; sources: Evidence[] };

export type Filing = { symbol: string; name: string; text: string; subject: string; url: string; date: string };
export type Upcoming = { date: string; what: string; url: string; source: string };

export type Facts = {
  symbol: string; ticker: string; name: string; exchange: string;
  price: number; asOf: string; open: boolean; stale: string | null;
  sectorName: string | null; moves: MoveRow[]; scope: Scope; summary: string; verdict: string;
  notes: string[]; priceUrl: string;
};
