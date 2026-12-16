import type { Stock } from "./types.ts";

/** Sector key -> the NSE sector index we compare against. */
export const SECTORS: Record<string, { index: string; name: string; words: string[] }> = {
  it: { index: "^CNXIT", name: "Nifty IT", words: ["it stocks", "it sector", "it shares", "it companies", "nifty it", "software stocks", "tech stocks"] },
  bank: { index: "^NSEBANK", name: "Nifty Bank", words: ["bank stocks", "banking stocks", "banking sector", "bank nifty", "nifty bank", "banks"] },
  psubank: { index: "^CNXPSUBANK", name: "Nifty PSU Bank", words: ["psu bank", "psu banks", "government banks", "public sector banks"] },
  fin: { index: "NIFTY_FIN_SERVICE.NS", name: "Nifty Financial Services", words: ["nbfc", "nbfcs", "financial stocks", "finance stocks", "insurance stocks"] },
  auto: { index: "^CNXAUTO", name: "Nifty Auto", words: ["auto stocks", "auto sector", "car stocks", "nifty auto", "automobile stocks"] },
  pharma: { index: "^CNXPHARMA", name: "Nifty Pharma", words: ["pharma stocks", "pharma sector", "nifty pharma", "medicine stocks"] },
  fmcg: { index: "^CNXFMCG", name: "Nifty FMCG", words: ["fmcg", "fmcg stocks", "consumer goods stocks"] },
  metal: { index: "^CNXMETAL", name: "Nifty Metal", words: ["metal stocks", "steel stocks", "metals", "nifty metal"] },
  realty: { index: "^CNXREALTY", name: "Nifty Realty", words: ["realty stocks", "real estate stocks", "property stocks", "nifty realty"] },
  energy: { index: "^CNXENERGY", name: "Nifty Energy", words: ["energy stocks", "oil stocks", "power stocks", "oil and gas stocks"] },
  infra: { index: "^CNXINFRA", name: "Nifty Infrastructure", words: ["infra stocks", "infrastructure stocks"] },
};

// symbol | name | other names people type | sector | N = in NIFTY 50
const RAW = `
RELIANCE|Reliance Industries|ril,reliance|energy|N
TCS|Tata Consultancy Services|tata consultancy|it|N
HDFCBANK|HDFC Bank|hdfc|bank|N
ICICIBANK|ICICI Bank|icici|bank|N
INFY|Infosys|infosys|it|N
BHARTIARTL|Bharti Airtel|airtel,bharti|infra|N
SBIN|State Bank of India|sbi,state bank|psubank|N
ITC|ITC|itc limited|fmcg|N
HINDUNILVR|Hindustan Unilever|hul,hindustan lever|fmcg|N
LT|Larsen & Toubro|larsen,l&t,l and t,larsen and toubro|infra|N
BAJFINANCE|Bajaj Finance||fin|N
BAJAJFINSV|Bajaj Finserv||fin|N
KOTAKBANK|Kotak Mahindra Bank|kotak,kotak bank|bank|N
HCLTECH|HCL Technologies|hcl,hcl tech|it|N
MARUTI|Maruti Suzuki|maruti suzuki india|auto|N
SUNPHARMA|Sun Pharmaceutical|sun pharma|pharma|N
AXISBANK|Axis Bank|axis|bank|N
M&M|Mahindra & Mahindra|mahindra,mahindra and mahindra,m and m|auto|N
NTPC|NTPC||energy|N
ULTRACEMCO|UltraTech Cement|ultratech|infra|N
TITAN|Titan Company|titan||N
ONGC|Oil and Natural Gas Corporation|ongc|energy|N
ADANIENT|Adani Enterprises|adani||N
ADANIPORTS|Adani Ports|adani port|infra|N
POWERGRID|Power Grid Corporation|power grid|energy|N
JSWSTEEL|JSW Steel|jsw|metal|N
COALINDIA|Coal India||energy|N
NESTLEIND|Nestle India|nestle,maggi|fmcg|N
TATASTEEL|Tata Steel||metal|N
ASIANPAINT|Asian Paints|asian paint||N
HDFCLIFE|HDFC Life Insurance|hdfc life|fin|N
GRASIM|Grasim Industries|grasim|infra|N
SBILIFE|SBI Life Insurance|sbi life|fin|N
TECHM|Tech Mahindra||it|N
DRREDDY|Dr Reddy's Laboratories|dr reddy,dr reddys,dr reddy's|pharma|N
CIPLA|Cipla||pharma|N
HINDALCO|Hindalco Industries|hindalco|metal|N
EICHERMOT|Eicher Motors|eicher,royal enfield|auto|N
APOLLOHOSP|Apollo Hospitals|apollo hospital,apollo||N
TATACONSUM|Tata Consumer Products|tata consumer,tata tea|fmcg|N
BAJAJ-AUTO|Bajaj Auto||auto|N
SHRIRAMFIN|Shriram Finance|shriram|fin|N
TRENT|Trent|zudio,westside||N
BEL|Bharat Electronics|bharat electronic||N
ETERNAL|Eternal|zomato,blinkit||N
JIOFIN|Jio Financial Services|jio financial,jio finance|fin|N
INDIGO|InterGlobe Aviation|indigo,interglobe||N
MAXHEALTH|Max Healthcare|max hospital||N
TMPV|Tata Motors Passenger Vehicles|tata motors,tata motor|auto|N
BSE|BSE Limited|bse ltd,bombay stock exchange|fin|N
WIPRO|Wipro||it|
TMCV|Tata Motors Commercial Vehicles|tata motors cv|auto|
INDUSINDBK|IndusInd Bank|indusind|bank|
BANKBARODA|Bank of Baroda|bob|psubank|
PNB|Punjab National Bank||psubank|
CANBK|Canara Bank|canara|psubank|
UNIONBANK|Union Bank of India|union bank|psubank|
YESBANK|Yes Bank||bank|
IDFCFIRSTB|IDFC First Bank|idfc,idfc first|bank|
FEDERALBNK|Federal Bank||bank|
LICI|Life Insurance Corporation|lic||
TATAPOWER|Tata Power||energy|
ADANIPOWER|Adani Power||energy|
ADANIGREEN|Adani Green Energy|adani green|energy|
SUZLON|Suzlon Energy|suzlon|energy|
IRFC|Indian Railway Finance Corporation|irfc|fin|
RVNL|Rail Vikas Nigam|rvnl|infra|
IRCTC|IRCTC|indian railway catering||
HAL|Hindustan Aeronautics|hal||
BHEL|Bharat Heavy Electricals|bhel||
IOC|Indian Oil Corporation|indian oil|energy|
BPCL|Bharat Petroleum|bpcl|energy|
HINDPETRO|Hindustan Petroleum|hpcl|energy|
GAIL|GAIL India|gail|energy|
VEDL|Vedanta||metal|
SAIL|Steel Authority of India|sail|metal|
DLF|DLF||realty|
LODHA|Lodha Developers|lodha,macrotech|realty|
GODREJPROP|Godrej Properties||realty|
DMART|Avenue Supermarts|dmart,d mart,d-mart||
BRITANNIA|Britannia Industries|britannia|fmcg|
DABUR|Dabur India|dabur|fmcg|
VBL|Varun Beverages||fmcg|
HEROMOTOCO|Hero MotoCorp|hero,hero moto|auto|
TVSMOTOR|TVS Motor|tvs|auto|
ASHOKLEY|Ashok Leyland||auto|
MOTHERSON|Samvardhana Motherson|motherson|auto|
DIVISLAB|Divi's Laboratories|divis,divi's|pharma|
LUPIN|Lupin||pharma|
ZYDUSLIFE|Zydus Lifesciences|zydus|pharma|
AUROPHARMA|Aurobindo Pharma|aurobindo|pharma|
PAYTM|One 97 Communications|paytm||
NYKAA|FSN E-Commerce|nykaa||
SWIGGY|Swiggy|||
POLICYBZR|PB Fintech|policybazaar||
IDEA|Vodafone Idea|vi,vodafone||
PIDILITIND|Pidilite Industries|pidilite,fevicol||
HAVELLS|Havells India|havells||
DIXON|Dixon Technologies|dixon||
CHOLAFIN|Cholamandalam Investment|chola|fin|
MUTHOOTFIN|Muthoot Finance|muthoot|fin|
PERSISTENT|Persistent Systems|persistent|it|
COFORGE|Coforge||it|
MPHASIS|Mphasis||it|
LTM|LTIMindtree|ltimindtree,mindtree|it|
AARTIIND|Aarti Industries|aarti||
ABB|ABB India|abb||
ACC|ACC|acc cement|infra|
AMBUJACEM|Ambuja Cements|ambuja|infra|
APEX|Apex Frozen Foods|apex frozen||
APOLLOTYRE|Apollo Tyres|apollo tyre|auto|
AVANTIFEED|Avanti Feeds|avanti||
BALRAMCHIN|Balrampur Chini Mills|balrampur|fmcg|
BDL|Bharat Dynamics|bharat dynamics||
BERGEPAINT|Berger Paints|berger||
BHARATFORG|Bharat Forge||auto|
BLUESTARCO|Blue Star|bluestar||
BOSCHLTD|Bosch|bosch india|auto|
CEATLTD|CEAT|ceat tyres|auto|
CHAMBLFERT|Chambal Fertilisers|chambal||
COROMANDEL|Coromandel International|coromandel||
CUMMINSIND|Cummins India|cummins||
DALMIASUG|Dalmia Bharat Sugar|dalmia sugar|fmcg|
DEEPAKNTR|Deepak Nitrite|deepak nitrate||
EIHOTEL|EIH|oberoi hotels||
ESCORTS|Escorts Kubota|escorts|auto|
FORTIS|Fortis Healthcare|fortis||
GOKEX|Gokaldas Exports|gokaldas||
ICICIGI|ICICI Lombard|icici lombard general insurance|fin|
INDHOTEL|Indian Hotels|taj hotels,indian hotels company||
INDIANB|Indian Bank||psubank|
INOXWIND|Inox Wind|inox||
IRCON|Ircon International|||
JSWENERGY|JSW Energy||energy|
KALYANKJIL|Kalyan Jewellers|kalyan||
KANSAINER|Kansai Nerolac|nerolac||
KIRLOSENG|Kirloskar Oil Engines|kirloskar,koel,kirloskar oil,kirloskar engines||
KPRMILL|KPR Mill|kpr||
M&MFIN|Mahindra Finance|mahindra and mahindra financial|fin|
MANAPPURAM|Manappuram Finance||fin|
MAZDOCK|Mazagon Dock|mazagon,mazagon dock shipbuilders||
MRF|MRF|mrf tyres|auto|
OBEROIRLTY|Oberoi Realty|oberoi|realty|
OIL|Oil India||energy|
PARADEEP|Paradeep Phosphates|paradeep||
SHREECEM|Shree Cement||infra|
SIEMENS|Siemens|siemens india||
SONACOMS|Sona BLW|sona comstar|auto|
SRF|SRF|||
TITAGARH|Titagarh Rail Systems|titagarh||
TRIVENI|Triveni Engineering|triveni|fmcg|
VOLTAS|Voltas|||
WAAREEENER|Waaree Energies|waaree||
WELSPUNLIV|Welspun Living|welspun||
MAHABANK|Bank of Maharashtra||psubank|
BANKINDIA|Bank of India|boi|psubank|
PGIL|Pearl Global|pearl global industries||
ICIL|Indo Count|indo count industries||
VTL|Vardhman Textiles|vardhman||
ARVIND|Arvind|arvind ltd||
TRIDENT|Trident|trident ltd||
MIRZAINT|Mirza International|mirza||
RELAXO|Relaxo Footwears|relaxo||
BATAINDIA|Bata India|bata||
METROBRAND|Metro Brands|metro shoes||
CAMPUS|Campus Activewear|campus shoes||
SENCO|Senco Gold|senco||
RAJESHEXPO|Rajesh Exports|||
WATERBASE|The Waterbase|waterbase||
UNOMINDA|Uno Minda|minda|auto|
EXIDEIND|Exide Industries|exide|auto|
BALKRISIND|Balkrishna Industries|bkt|auto|
JKTYRE|JK Tyre||auto|
NAVINFLUOR|Navin Fluorine|navin||
TATACHEM|Tata Chemicals|||
UPL|UPL|||
PIIND|PI Industries|||
POLYCAB|Polycab India|polycab||
KEI|KEI Industries|kei||
FINCABLES|Finolex Cables|finolex||
RRKABEL|R R Kabel|rr kabel||
STLTECH|Sterlite Technologies|sterlite tech,stl||
BIRLACABLE|Birla Cable|||
PRESTIGE|Prestige Estates|prestige|realty|
BRIGADE|Brigade Enterprises|brigade|realty|
PHOENIXLTD|Phoenix Mills|phoenix|realty|
SOBHA|Sobha||realty|
LTF|L&T Finance|lt finance|fin|
SUNDARMFIN|Sundaram Finance||fin|
STARHEALTH|Star Health||fin|
GICRE|GIC Re||fin|
COCHINSHIP|Cochin Shipyard|||
GRSE|Garden Reach Shipbuilders|garden reach||
DATAPATTNS|Data Patterns|||
SOLARINDS|Solar Industries|||
RITES|RITES|||
RAILTEL|RailTel|railtel corporation||
JWL|Jupiter Wagons|||
NHPC|NHPC||energy|
SJVN|SJVN||energy|
NTPCGREEN|NTPC Green Energy|ntpc green|energy|
PREMIERENE|Premier Energies|||
PETRONET|Petronet LNG|petronet|energy|
IGL|Indraprastha Gas||energy|
AMBER|Amber Enterprises|amber||
KAYNES|Kaynes Technology|kaynes||
CROMPTON|Crompton Greaves Consumer|crompton||
WHIRLPOOL|Whirlpool of India|whirlpool||
LGEINDIA|LG Electronics India|lg electronics||
JKCEMENT|JK Cement||infra|
DALBHARAT|Dalmia Bharat|dalmia cement|infra|
RAMCOCEM|Ramco Cements|ramco|infra|
JINDALSTEL|Jindal Steel|jindal steel and power,jspl|metal|
NMDC|NMDC||metal|
NATIONALUM|NALCO|national aluminium|metal|
HINDZINC|Hindustan Zinc||metal|
MARICO|Marico||fmcg|
GODREJCP|Godrej Consumer||fmcg|
COLPAL|Colgate-Palmolive|colgate|fmcg|
GLENMARK|Glenmark Pharma|glenmark|pharma|
TORNTPHARM|Torrent Pharma||pharma|
BIOCON|Biocon||pharma|
MEDANTA|Global Health|medanta||
LEMONTREE|Lemon Tree Hotels|lemon tree||
CHALET|Chalet Hotels|||
ITCHOTELS|ITC Hotels|||
RENUKA|Shree Renuka Sugars|renuka sugars||
BAJAJHIND|Bajaj Hindusthan Sugar|||
GNFC|GNFC|||
FACT|FACT|||
RCF|Rashtriya Chemicals|||
NFL|National Fertilizers|||
KPIL|Kalpataru Projects|kalpataru||
KEC|KEC International|kec||
THERMAX|Thermax|||
CGPOWER|CG Power|||
INDUSTOWER|Indus Towers|||
HFCL|HFCL|||
KPITTECH|KPIT Technologies|kpit|it|
TATAELXSI|Tata Elxsi|elxsi|it|
MTNL|MTNL|||
CHENNPETRO|Chennai Petroleum||energy|
MRPL|MRPL||energy|
`;

export const STOCKS: Stock[] = RAW.trim().split("\n").map((line) => {
  const [symbol, name, aliases, sector, n] = line.split("|");
  return { symbol: `${symbol}.NS`, name, aliases: aliases ? aliases.split(",") : [], sector: sector || null, nifty50: n === "N" };
});
const BY_SYMBOL = new Map(STOCKS.map((s) => [s.symbol, s]));
export const findStock = (symbol: string) => BY_SYMBOL.get(symbol);

/** Yahoo's industry text -> our sector key, for stocks not in the list above. */
export function sectorFromIndustry(industry = "", sector = ""): string | null {
  const s = `${industry} ${sector}`.toLowerCase();
  if (/software|information technology services/.test(s)) return "it";
  if (/^banks/.test(industry.toLowerCase())) return "bank";
  if (/auto/.test(s)) return "auto";
  if (/drug|pharma/.test(s)) return "pharma";
  if (/steel|aluminum|copper|metals/.test(s)) return "metal";
  if (/real estate/.test(s)) return "realty";
  if (/tobacco|packaged foods|household|beverages|consumer defensive/.test(s)) return "fmcg";
  if (/credit|insurance|capital markets|asset management|financial/.test(s)) return "fin";
  if (/oil|gas|utilities|energy/.test(s)) return "energy";
  if (/engineering & construction|building materials|telecom/.test(s)) return "infra";
  return null;
}
