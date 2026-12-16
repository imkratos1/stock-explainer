import { findStock } from "./stocks.ts";

/**
 * Industries in the words people use. An index tracks the industry where NSE has one;
 * otherwise a few of its large listed companies stand in for it.
 */
export type Industry = { name: string; index?: string; stocks: string[]; yahoo?: RegExp };
export const INDUSTRIES: Record<string, Industry> = {
  it: { name: "IT companies", index: "^CNXIT", stocks: ["TCS", "INFY", "HCLTECH", "WIPRO", "TECHM", "LTM", "PERSISTENT", "COFORGE", "MPHASIS", "KPITTECH"], yahoo: /software|information technology/i },
  bank: { name: "Private banks", index: "^NSEBANK", stocks: ["HDFCBANK", "ICICIBANK", "AXISBANK", "KOTAKBANK", "INDUSINDBK", "FEDERALBNK", "IDFCFIRSTB", "YESBANK"], yahoo: /^banks/i },
  psubank: { name: "Government banks", index: "^CNXPSUBANK", stocks: ["SBIN", "BANKBARODA", "PNB", "CANBK", "UNIONBANK", "INDIANB", "BANKINDIA", "MAHABANK"] },
  nbfc: { name: "Loan companies", stocks: ["BAJFINANCE", "CHOLAFIN", "SHRIRAMFIN", "M&MFIN", "LTF", "SUNDARMFIN"], yahoo: /credit services|mortgage/i },
  goldloan: { name: "Gold loan companies", stocks: ["MUTHOOTFIN", "MANAPPURAM"] },
  insurance: { name: "Insurance companies", stocks: ["LICI", "SBILIFE", "HDFCLIFE", "ICICIGI", "STARHEALTH", "GICRE"], yahoo: /insurance/i },
  auto: { name: "Car and bike makers", index: "^CNXAUTO", stocks: ["MARUTI", "M&M", "TMPV", "BAJAJ-AUTO", "TVSMOTOR", "EICHERMOT", "HEROMOTOCO"], yahoo: /auto manufacturers/i },
  autoparts: { name: "Auto parts makers", stocks: ["BOSCHLTD", "MOTHERSON", "BHARATFORG", "UNOMINDA", "SONACOMS", "EXIDEIND"], yahoo: /auto parts/i },
  tyres: { name: "Tyre makers", stocks: ["MRF", "BALKRISIND", "APOLLOTYRE", "CEATLTD", "JKTYRE"] },
  tractors: { name: "Tractor makers", stocks: ["M&M", "ESCORTS"], yahoo: /farm & heavy/i },
  pharma: { name: "Medicine makers", index: "^CNXPHARMA", stocks: ["SUNPHARMA", "DRREDDY", "CIPLA", "LUPIN", "AUROPHARMA", "DIVISLAB", "ZYDUSLIFE", "TORNTPHARM", "GLENMARK", "BIOCON"], yahoo: /drug|pharma|biotech/i },
  hospitals: { name: "Hospitals", stocks: ["APOLLOHOSP", "MAXHEALTH", "FORTIS", "MEDANTA"], yahoo: /medical care/i },
  fmcg: { name: "Everyday goods companies", index: "^CNXFMCG", stocks: ["HINDUNILVR", "ITC", "NESTLEIND", "BRITANNIA", "DABUR", "TATACONSUM", "MARICO", "GODREJCP", "COLPAL", "VBL"], yahoo: /packaged foods|household|tobacco|beverages/i },
  electronics: { name: "AC and appliance makers", stocks: ["DIXON", "HAVELLS", "VOLTAS", "BLUESTARCO", "LGEINDIA", "AMBER", "CROMPTON", "WHIRLPOOL"], yahoo: /consumer electronics|furnishings, fixtures/i },
  metal: { name: "Metal companies", index: "^CNXMETAL", stocks: ["TATASTEEL", "JSWSTEEL", "HINDALCO", "VEDL", "SAIL", "JINDALSTEL", "NMDC", "NATIONALUM", "HINDZINC"], yahoo: /steel|alumin|copper|metals/i },
  cement: { name: "Cement companies", stocks: ["ULTRACEMCO", "AMBUJACEM", "SHREECEM", "ACC", "DALBHARAT", "JKCEMENT", "RAMCOCEM"], yahoo: /building materials/i },
  realty: { name: "Property developers", index: "^CNXREALTY", stocks: ["DLF", "LODHA", "GODREJPROP", "PRESTIGE", "OBEROIRLTY", "PHOENIXLTD", "BRIGADE", "SOBHA"], yahoo: /real estate/i },
  capgoods: { name: "Engineering companies", stocks: ["LT", "SIEMENS", "ABB", "BHEL", "CGPOWER", "THERMAX", "KEC", "KPIL"], yahoo: /engineering & construction|electrical equipment|specialty industrial machinery/i },
  engines: { name: "Engine and generator makers", stocks: ["CUMMINSIND", "KIRLOSENG"] },
  defence: { name: "Defence companies", stocks: ["HAL", "BEL", "MAZDOCK", "BDL", "COCHINSHIP", "GRSE", "SOLARINDS", "DATAPATTNS"], yahoo: /aerospace/i },
  rail: { name: "Railway companies", stocks: ["IRFC", "RVNL", "IRCON", "RITES", "RAILTEL", "TITAGARH", "JWL"], yahoo: /railroads/i },
  power: { name: "Power companies", stocks: ["NTPC", "POWERGRID", "ADANIPOWER", "TATAPOWER", "JSWENERGY", "NHPC", "SJVN"], yahoo: /utilities/i },
  renew: { name: "Solar and wind companies", stocks: ["ADANIGREEN", "NTPCGREEN", "SUZLON", "WAAREEENER", "PREMIERENE", "INOXWIND"], yahoo: /solar|renewable/i },
  omc: { name: "Petrol pump companies", stocks: ["IOC", "BPCL", "HINDPETRO", "CHENNPETRO", "MRPL"], yahoo: /refining/i },
  upstream: { name: "Oil producers", stocks: ["ONGC", "OIL"], yahoo: /oil & gas e&p/i },
  airlines: { name: "Airlines", stocks: ["INDIGO"], yahoo: /airlines/i },
  travel: { name: "Hotels and travel", stocks: ["INDHOTEL", "ITCHOTELS", "EIHOTEL", "LEMONTREE", "CHALET", "IRCTC"], yahoo: /lodging|travel/i },
  paints: { name: "Paint makers", stocks: ["ASIANPAINT", "BERGEPAINT", "KANSAINER"] },
  chem: { name: "Chemical makers", stocks: ["SRF", "PIIND", "UPL", "TATACHEM", "NAVINFLUOR", "DEEPAKNTR", "AARTIIND"], yahoo: /chemicals/i },
  fertiliser: { name: "Fertiliser makers", stocks: ["COROMANDEL", "CHAMBLFERT", "FACT", "GNFC", "PARADEEP", "RCF", "NFL"], yahoo: /agricultural inputs/i },
  sugar: { name: "Sugar makers", stocks: ["BALRAMCHIN", "TRIVENI", "RENUKA", "DALMIASUG", "BAJAJHIND"], yahoo: /confectioners/i },
  textile: { name: "Clothing makers", stocks: ["KPRMILL", "GOKEX", "PGIL", "WELSPUNLIV", "VTL", "ARVIND", "TRIDENT", "ICIL"], yahoo: /textile|apparel/i },
  seafood: { name: "Shrimp exporters", stocks: ["AVANTIFEED", "APEX", "WATERBASE"] },
  shoes: { name: "Shoes and leather", stocks: ["METROBRAND", "BATAINDIA", "RELAXO", "CAMPUS", "MIRZAINT"], yahoo: /footwear/i },
  cables: { name: "Cable makers", stocks: ["POLYCAB", "KEI", "RRKABEL", "FINCABLES", "STLTECH", "BIRLACABLE"] },
  jewel: { name: "Jewellers", stocks: ["TITAN", "KALYANKJIL", "SENCO", "RAJESHEXPO"], yahoo: /luxury goods/i },
  telecom: { name: "Phone networks", stocks: ["BHARTIARTL", "IDEA", "INDUSTOWER", "HFCL"], yahoo: /telecom/i },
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
export const tracked = (k: string): string[] => { const i = INDUSTRIES[k]; return i.index ? [i.index] : i.stocks.slice(0, 8).map((s) => `${s}.NS`); };
