import { findStock } from "./stocks.ts";

/**
 * Industries in the words people use. An index tracks the industry where NSE has one;
 * otherwise a few of its large listed companies stand in for it.
 */
export type Industry = { name: string; index?: string; stocks: string[]; yahoo?: RegExp };
export const INDUSTRIES: Record<string, Industry> = {
  it: { name: "IT companies", index: "^CNXIT", stocks: ["TCS", "INFY", "HCLTECH", "WIPRO", "TECHM", "LTM", "PERSISTENT", "COFORGE"], yahoo: /software|information technology/i },
  bank: { name: "Private banks", index: "^NSEBANK", stocks: ["HDFCBANK", "ICICIBANK", "AXISBANK", "KOTAKBANK", "INDUSINDBK"], yahoo: /^banks/i },
  psubank: { name: "Government banks", index: "^CNXPSUBANK", stocks: ["SBIN", "BANKBARODA", "PNB", "CANBK", "UNIONBANK", "INDIANB"] },
  nbfc: { name: "Loan companies", stocks: ["BAJFINANCE", "CHOLAFIN", "SHRIRAMFIN", "M&MFIN"], yahoo: /credit services|mortgage/i },
  goldloan: { name: "Gold loan companies", stocks: ["MUTHOOTFIN", "MANAPPURAM"] },
  insurance: { name: "Insurance companies", stocks: ["ICICIGI", "HDFCLIFE", "SBILIFE", "LICI"], yahoo: /insurance/i },
  auto: { name: "Car and bike makers", index: "^CNXAUTO", stocks: ["MARUTI", "TMPV", "BAJAJ-AUTO", "HEROMOTOCO", "EICHERMOT", "TVSMOTOR"], yahoo: /auto manufacturers/i },
  autoparts: { name: "Auto parts makers", stocks: ["BHARATFORG", "SONACOMS", "MOTHERSON", "BOSCHLTD"], yahoo: /auto parts/i },
  tyres: { name: "Tyre makers", stocks: ["MRF", "APOLLOTYRE", "CEATLTD"] },
  tractors: { name: "Tractor makers", stocks: ["M&M", "ESCORTS"], yahoo: /farm & heavy/i },
  pharma: { name: "Medicine makers", index: "^CNXPHARMA", stocks: ["SUNPHARMA", "DRREDDY", "CIPLA", "DIVISLAB", "LUPIN", "AUROPHARMA"], yahoo: /drug|pharma|biotech/i },
  hospitals: { name: "Hospitals", stocks: ["APOLLOHOSP", "MAXHEALTH", "FORTIS"], yahoo: /medical care/i },
  fmcg: { name: "Everyday goods companies", index: "^CNXFMCG", stocks: ["HINDUNILVR", "ITC", "NESTLEIND", "BRITANNIA", "DABUR", "TATACONSUM"], yahoo: /packaged foods|household|tobacco|beverages/i },
  electronics: { name: "AC and appliance makers", stocks: ["VOLTAS", "HAVELLS", "BLUESTARCO", "DIXON"], yahoo: /consumer electronics|furnishings, fixtures/i },
  metal: { name: "Metal companies", index: "^CNXMETAL", stocks: ["TATASTEEL", "JSWSTEEL", "HINDALCO", "VEDL", "SAIL"], yahoo: /steel|alumin|copper|metals/i },
  cement: { name: "Cement companies", stocks: ["ULTRACEMCO", "AMBUJACEM", "SHREECEM", "ACC"], yahoo: /building materials/i },
  realty: { name: "Property developers", index: "^CNXREALTY", stocks: ["DLF", "GODREJPROP", "LODHA", "OBEROIRLTY"], yahoo: /real estate/i },
  capgoods: { name: "Engineering companies", stocks: ["LT", "SIEMENS", "ABB", "BHEL"], yahoo: /engineering & construction|electrical equipment|specialty industrial machinery/i },
  engines: { name: "Engine and generator makers", stocks: ["CUMMINSIND", "KIRLOSENG"] },
  defence: { name: "Defence companies", stocks: ["HAL", "BEL", "BDL", "MAZDOCK"], yahoo: /aerospace/i },
  rail: { name: "Railway companies", stocks: ["RVNL", "IRCON", "IRFC", "TITAGARH"], yahoo: /railroads/i },
  power: { name: "Power companies", stocks: ["NTPC", "POWERGRID", "TATAPOWER", "JSWENERGY"], yahoo: /utilities/i },
  renew: { name: "Solar and wind companies", stocks: ["SUZLON", "WAAREEENER", "INOXWIND"], yahoo: /solar|renewable/i },
  omc: { name: "Petrol pump companies", stocks: ["BPCL", "HINDPETRO", "IOC"], yahoo: /refining/i },
  upstream: { name: "Oil producers", stocks: ["ONGC", "OIL"], yahoo: /oil & gas e&p/i },
  airlines: { name: "Airlines", stocks: ["INDIGO"], yahoo: /airlines/i },
  travel: { name: "Hotels and travel", stocks: ["INDHOTEL", "EIHOTEL", "IRCTC"], yahoo: /lodging|travel/i },
  paints: { name: "Paint makers", stocks: ["ASIANPAINT", "BERGEPAINT", "KANSAINER"] },
  chem: { name: "Chemical makers", stocks: ["SRF", "DEEPAKNTR", "AARTIIND"], yahoo: /chemicals/i },
  fertiliser: { name: "Fertiliser makers", stocks: ["COROMANDEL", "CHAMBLFERT", "PARADEEP"], yahoo: /agricultural inputs/i },
  sugar: { name: "Sugar makers", stocks: ["BALRAMCHIN", "TRIVENI", "DALMIASUG"], yahoo: /confectioners/i },
  textile: { name: "Clothing exporters", stocks: ["KPRMILL", "WELSPUNLIV", "GOKEX"], yahoo: /textile|apparel/i },
  seafood: { name: "Shrimp exporters", stocks: ["AVANTIFEED", "APEX"] },
  jewel: { name: "Jewellers", stocks: ["TITAN", "KALYANKJIL"], yahoo: /luxury goods/i },
  telecom: { name: "Phone networks", stocks: ["BHARTIARTL", "IDEA"], yahoo: /telecom/i },
};
export type IndustryKey = string;

/** Every industry a company belongs to. Its own listing here wins over Yahoo's label. */
export function industriesOf(symbol: string, yahooIndustry = "", yahooSector = ""): string[] {
  const t = symbol.replace(/\.(NS|BO)$/, "");
  const listed = Object.entries(INDUSTRIES).filter(([, i]) => i.stocks.includes(t)).map(([k]) => k);
  if (listed.length) return listed;
  const label = Object.entries(INDUSTRIES).find(([, i]) => i.yahoo?.test(yahooIndustry) || (i.yahoo && !yahooIndustry && i.yahoo.test(yahooSector)));
  if (label) return [label[0]];
  const s = findStock(`${t}.NS`)?.sector;
  const own: Record<string, string> = { it: "it", bank: "bank", psubank: "psubank", fin: "nbfc", auto: "auto", pharma: "pharma", fmcg: "fmcg", metal: "metal", realty: "realty", infra: "capgoods", energy: "power" };
  return s && own[s] ? [own[s]] : [];
}
export const tracked = (k: string): string[] => { const i = INDUSTRIES[k]; return i.index ? [i.index] : i.stocks.map((s) => `${s}.NS`); };
