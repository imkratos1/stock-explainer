import type { Evidence } from "./types.ts";

/**
 * The rulebook: what usually happens to each industry when something happens in the world.
 * Written by hand and kept in one place so it can be checked. The AI may say which of these
 * an event is; it may not change who gains or loses from it.
 */
export type Way = "up" | "down";
export type Effect = { who: string; way: Way; why: string };
export type Side = { name: string; effects: Effect[]; changes: string; /** Headline words that show it went this way. */ when: RegExp };
export type Driver = { about: RegExp; up: Side; down: Side };
const g = (who: string, why: string): Effect => ({ who, way: "up", why });
const l = (who: string, why: string): Effect => ({ who, way: "down", why });

export const DRIVERS: Record<string, Driver> = {
  oil: {
    about: /\b(crude|brent|opec|oil prices?)\b/i,
    up: { name: "Oil is getting costlier", when: /\b(rise|rises|rose|jump|jumps|surge|surges|soar|soars|climb|climbs|spike|spikes|gain|gains|higher|rally|supply (cut|fears|disruption)|output cut)\b/i,
      effects: [g("upstream", "They sell oil, so each barrel earns more."), l("omc", "They buy oil and cannot always raise pump prices at once."), l("airlines", "Fuel is one of their biggest costs."), l("paints", "Many paint ingredients are made from oil."), l("tyres", "Synthetic rubber is made from oil.")], changes: "Oil falling back, or a cut in fuel tax." },
    down: { name: "Oil is getting cheaper", when: /\b(fall|falls|fell|drop|drops|slip|slips|slide|slides|plunge|plunges|tumble|tumbles|lower|ease|eases|decline|declines)\b/i,
      effects: [g("omc", "They pay less for oil while pump prices often stay the same."), g("airlines", "Fuel, one of their biggest costs, gets cheaper."), g("paints", "Their oil-based ingredients get cheaper."), l("upstream", "They earn less for each barrel they sell.")], changes: "A supply cut or conflict that pushes oil back up." },
  },
  rupee: {
    about: /\brupee\b/i,
    up: { name: "The rupee is getting stronger", when: /\brupee\b.*\b(gain|gains|rise|rises|strengthen|strengthens|stronger|appreciate|appreciates|recover|recovers|higher|up)\b/i,
      effects: [g("airlines", "Their dollar bills for planes and fuel cost less."), l("it", "They earn in dollars, which convert to fewer rupees."), l("textile", "Their export income converts to fewer rupees.")], changes: "The rupee weakening again." },
    down: { name: "The rupee is getting weaker", when: /\brupee\b.*\b(fall|falls|fell|weaken|weakens|weaker|low|slip|slips|drop|drops|depreciate|depreciates|down|slide|slides)\b/i,
      effects: [g("it", "They earn in dollars, which convert to more rupees."), g("pharma", "Large exporters, so dollar income is worth more."), g("textile", "Their export income converts to more rupees."), l("airlines", "Planes and fuel are paid for in dollars."), l("electronics", "Many parts are imported and cost more.")], changes: "The RBI stepping in to support the rupee." },
  },
  rbi: {
    about: /\b(rbi|repo rate|reserve bank of india|monetary policy committee|mpc)\b/i,
    up: { name: "Indian interest rates are going up", when: /\b(hikes?|raises?|raised|increases?|hawkish|higher rates?|tighten\w*)\b/i,
      effects: [l("realty", "Home loans cost more, so fewer people buy."), l("auto", "Vehicle loans cost more."), l("nbfc", "They borrow money to lend it, and that gets costlier.")], changes: "The RBI signalling a pause or a cut." },
    down: { name: "Indian interest rates are coming down", when: /\b(cuts?|lowers?|lowered|reduces?|dovish|eases?|easing)\b/i,
      effects: [g("realty", "Home loans cost less, so more people can buy."), g("auto", "Vehicle loans cost less."), g("nbfc", "Their own borrowing gets cheaper.")], changes: "Inflation rising, which could stop further cuts." },
  },
  fed: {
    about: /\b(fed|federal reserve|fomc|us (interest )?rates?)\b/i,
    up: { name: "US interest rates are going up", when: /\b(hikes?|raises?|raised|increases?|hawkish|higher|high-interest)\b/i,
      effects: [l("it", "Their US clients tend to spend less on projects."), l("bank", "Foreign funds often move money from Indian shares to US bonds, and they own a lot of bank shares.")], changes: "Weak US jobs or inflation numbers that make the Fed stop." },
    down: { name: "US interest rates are coming down", when: /\b(cuts?|lowers?|lowered|reduces?|dovish|eases?|easing)\b/i,
      effects: [g("it", "Their US clients tend to spend more freely."), g("bank", "Foreign money often returns to Indian shares, and banks get a large part."), g("metal", "A weaker dollar usually lifts metal prices.")], changes: "US inflation rising again." },
  },
  rain: {
    about: /\b(drought|monsoon|rainfall|rain deficit|el ni[nñ]o|la ni[nñ]a|crops?|reservoirs?|water (crisis|shortage|scarcity))\b/i,
    up: { name: "Good rains for farmers", when: /\b(normal|above[- ]normal|good|surplus|revival|revives|bumper|record (output|crop))\b/i,
      effects: [g("tractors", "Farmers buy more when crops do well."), g("fertiliser", "More land is planted."), g("fmcg", "Villages have more money to spend.")], changes: "Rains stopping early or flooding fields." },
    down: { name: "Too little rain", when: /\b(drought|deficit|deficient|weak|below[- ]normal|delayed|poor|scarcity|shortage|crisis|fail\w*|dry)\b/i,
      effects: [l("psubank", "They lend the most to farmers, who may struggle to repay."), l("tractors", "Farmers put off buying when crops fail."), l("fertiliser", "Less land is planted."), l("fmcg", "Villages have less money to spend.")], changes: "Better rain, or a government relief package." },
  },
  storm: {
    about: /\b(cyclones?|floods?|flooding|earthquakes?|landslides?|cloudburst)\b/i,
    up: { name: "Rebuilding after a disaster", when: /\b(rebuild\w*|reconstruction|relief package|rehabilitation)\b/i, effects: [g("cement", "Homes and roads need rebuilding.")], changes: "Relief money being delayed." },
    down: { name: "Floods, storm or earthquake", when: /./, effects: [l("insurance", "They must pay for damage to homes, vehicles and factories."), l("cement", "Building work stops for a while."), l("travel", "People cancel trips to the area.")], changes: "Damage turning out smaller than feared." },
  },
  tariff: {
    about: /\b(tariffs?|trade (deal|pact|agreement|talks|war)|fta|free trade)\b/i,
    up: { name: "Higher taxes on Indian exports", when: /\b(impos\w*|hikes?|raises?|threat\w*|new tariffs?|additional|doubles?|slaps?|collapse\w*|stall\w*|trade war)\b/i,
      effects: [l("textile", "Most of what they make is sold abroad."), l("autoparts", "They sell a lot to US and European car makers."), l("seafood", "Most of their shrimp is sold abroad."), l("jewel", "Gems and jewellery are a big export.")], changes: "A trade deal, or a delay in the new taxes." },
    down: { name: "Trade deal or lower taxes on exports", when: /\b(sign\w*|agree\w*|cuts?|lowers?|eases?|relief|clinch\w*|conclude\w*|finali[sz]e\w*|exempt\w*|deal (done|close)|waive\w*|zero-?duty|duty-?free|opens?)\b/i,
      effects: [g("textile", "Their goods get cheaper for foreign buyers."), g("autoparts", "Easier sales to foreign car makers."), g("seafood", "Most of their shrimp is sold abroad."), g("jewel", "Gems and jewellery are a big export.")], changes: "Talks breaking down, or the final terms leaving these goods out." },
  },
  visa: {
    about: /\b(h-?1b|visa (fee|rule|wage|cap)|outsourcing (tax|bill))\b/i,
    up: { name: "Tougher US visa or outsourcing rules", when: /\b(hikes?|raises?|tighten\w*|curb\w*|finalis\w*|finaliz\w*|higher|restrict\w*|ban\w*|fee|tax)\b/i, effects: [l("it", "Sending staff to the US, or doing US work from India, costs more.")], changes: "A court stopping the rule, or exceptions for existing staff." },
    down: { name: "Easier US visa rules", when: /\b(eases?|relax\w*|scrap\w*|block\w*|struck down|withdraw\w*|relief)\b/i, effects: [g("it", "Sending staff to the US costs less.")], changes: "The rule coming back in another form." },
  },
  war: {
    about: /\b(war|conflict|missiles?|airstrikes?|strikes? on|ceasefire|truce|border (tension|clash)|military|invasion|hormuz|red sea)\b/i,
    up: { name: "War or rising tension", when: /\b(attack\w*|strikes?|escalat\w*|war|missiles?|invasion|tension\w*|clash\w*|blockade|closure)\b/i,
      effects: [g("defence", "Governments usually order more equipment."), g("upstream", "Oil often gets costlier in a conflict."), l("airlines", "Closed airspace and costlier fuel."), l("omc", "They pay more if oil jumps."), l("travel", "People put off trips.")], changes: "A ceasefire." },
    down: { name: "Ceasefire or easing tension", when: /\b(ceasefire|truce|peace|de-?escalat\w*|withdraw\w*|eases?)\b/i,
      effects: [g("airlines", "Routes reopen and fuel often gets cheaper."), g("travel", "People start booking again."), g("omc", "Oil often gets cheaper."), l("defence", "Hopes of urgent orders fade.")], changes: "Fighting starting again." },
  },
  gold: {
    about: /\bgold\b(?! (loan|medal|etf))/i,
    up: { name: "Gold is getting costlier", when: /\b(rise|rises|rose|jump|jumps|surge|surges|soar|soars|record|high|climb|climbs|gain|gains|rally)\b/i, effects: [g("goldloan", "The gold they hold against loans is worth more."), l("jewel", "Shoppers buy fewer grams.")], changes: "Gold falling back, or a cut in import duty." },
    down: { name: "Gold is getting cheaper", when: /\b(fall|falls|fell|drop|drops|slip|slips|slump|slumps|tumble|tumbles|low|plunge|plunges|crash\w*)\b/i, effects: [g("jewel", "More people buy when gold is cheaper."), l("goldloan", "The gold they hold against loans is worth less.")], changes: "Gold rising again." },
  },
  steel: {
    about: /\b(steel|aluminium|copper|iron ore|metal prices?|safeguard duty|anti-?dumping)\b/i,
    up: { name: "Metal prices up, or imports held back", when: /\b(safeguard|anti-?dumping|import duty|rise|rises|surge|surges|jump|jumps|rally|high|hikes?|raises?|higher)\b/i, effects: [g("metal", "They can charge more."), l("auto", "Steel is a big part of what a vehicle costs."), l("electronics", "Copper and steel are big costs for appliances.")], changes: "Duties being removed, or weak demand from China." },
    down: { name: "Metal prices down, or cheap imports", when: /\b(cheap|dumping|fall|falls|fell|drop|drops|slump|slumps|low|lower|glut|oversupply|cuts?)\b/i, effects: [l("metal", "They earn less per tonne."), g("auto", "A big cost gets cheaper.")], changes: "A duty on cheap imports." },
  },
  tax: {
    about: /\b(gst|income tax|tax (cut|relief|slab|hike)|cess|excise)\b/i,
    up: { name: "Higher taxes on goods", when: /\b(hikes?|raises?|raised|increases?|higher|new cess|impos\w*)\b/i, effects: [l("fmcg", "Goods cost more, so people buy less."), l("auto", "Vehicles cost more.")], changes: "The tax being rolled back or limited to some goods." },
    down: { name: "Lower taxes for buyers", when: /\b(cuts?|lowers?|lowered|reduces?|relief|slash\w*|exempt\w*)\b/i, effects: [g("fmcg", "Goods get cheaper and people have more to spend."), g("auto", "Vehicles get cheaper."), g("electronics", "ACs and appliances get cheaper.")], changes: "The cut being smaller than people hope." },
  },
  capex: {
    about: /\b(capex|infrastructure|highways?|railways?|metro|smart cit|public works|cabinet (approves|clears))\b/i,
    up: { name: "More government building work", when: /\b(approv\w*|clears?|boost\w*|raises?|higher|record|hikes?|sanction\w*|launch\w*|crore)\b/i, effects: [g("capgoods", "They win contracts to build."), g("cement", "Building uses cement."), g("rail", "Railway projects bring orders.")], changes: "Projects being delayed or money not being released." },
    down: { name: "Less government building work", when: /\b(cuts?|slash\w*|lower|delay\w*|slow\w*|reduces?|stall\w*)\b/i, effects: [l("capgoods", "Fewer contracts."), l("cement", "Less building."), l("rail", "Fewer railway orders.")], changes: "Spending picking up again." },
  },
  defence: {
    about: /\b(defence|defense|fighter jets?|warships?|submarines?|drones?|dac)\b/i,
    up: { name: "New defence orders", when: /\b(order\w*|approv\w*|clears?|deal|procure\w*|contract\w*|buy\w*|raises?|higher|boost\w*|export\w*)\b/i, effects: [g("defence", "They supply the armed forces.")], changes: "Orders going to foreign companies, or delays in signing." },
    down: { name: "Defence orders cut or delayed", when: /\b(cuts?|cancel\w*|delay\w*|scrap\w*)\b/i, effects: [l("defence", "Fewer orders.")], changes: "Orders being restarted." },
  },
  green: {
    about: /\b(solar|wind power|wind energy|renewable|green hydrogen|battery storage|clean energy)\b/i,
    up: { name: "Support for solar and wind", when: /\b(subsid\w*|approv\w*|scheme|boost\w*|targets?|incentive\w*|clears?|tender\w*|order\w*|record)\b/i, effects: [g("renew", "More projects and orders.")], changes: "Support being cut, or projects not getting grid connections." },
    down: { name: "Less support for solar and wind", when: /\b(cuts?|ends?|withdraw\w*|cancel\w*|curtail\w*|slow\w*|glut|delay\w*)\b/i, effects: [l("renew", "Fewer projects and lower prices.")], changes: "New government support." },
  },
  heat: {
    about: /\b(heat ?waves?|power demand|electricity demand|power shortage|hotter)\b/i,
    up: { name: "Hot weather and high power use", when: /./, effects: [g("power", "They sell more electricity."), g("electronics", "More ACs and coolers are sold.")], changes: "Early rain that cools things down." },
    down: { name: "Weak power use", when: /\b(falls?|fell|drops?|decline\w*|weak|lower|slump\w*)\b/i, effects: [l("power", "They sell less electricity."), l("electronics", "Fewer ACs and coolers are sold.")], changes: "A hot spell." },
  },
  illness: {
    about: /\b(pandemic|outbreak|virus|epidemic|lockdown|covid)\b/i,
    up: { name: "Disease outbreak", when: /./, effects: [g("pharma", "Demand for medicines rises."), g("hospitals", "More patients."), l("airlines", "People stop flying."), l("travel", "People cancel trips.")], changes: "The outbreak being controlled quickly." },
    down: { name: "Outbreak easing", when: /\b(eases?|ends?|over|contained|lifts?|lifted)\b/i, effects: [g("airlines", "People fly again."), g("travel", "Bookings return.")], changes: "A new wave." },
  },
  usfda: {
    about: /\b(us ?fda|drug (price|tariff)|generic drugs?)\b/i,
    up: { name: "US approval for Indian medicines", when: /\b(approv\w*|clears?|nod|no observations|closes? inspection)\b/i, effects: [g("pharma", "They can sell more in the US, their largest market.")], changes: "The gain usually stays with the company named, not all of them." },
    down: { name: "US trouble for Indian medicine makers", when: /\b(warning|observations?|import alert|form 483|recall\w*|tariffs?|price cuts?|ban)\b/i, effects: [l("pharma", "Sales to the US, their largest market, may be held up.")], changes: "The problem being fixed, or affecting only one factory." },
  },
  ai: {
    about: /\b(data cent(er|re)s?|hyperscal\w*)\b/i,
    up: { name: "More data centres being built", when: /\b(invest\w*|build\w*|plans?|order\w*|crore|billion|expand\w*|deal|approv\w*|set up)\b/i, effects: [g("engines", "Each data centre needs large backup generators."), g("capgoods", "They supply electrical equipment."), g("power", "Data centres use a lot of electricity.")], changes: "Big technology companies cutting back on spending." },
    down: { name: "Data centre plans cut back", when: /\b(cuts?|slow\w*|cancel\w*|pause\w*|scrap\w*|bubble|fears)\b/i, effects: [l("engines", "Fewer backup generators are needed."), l("capgoods", "Fewer equipment orders.")], changes: "New investment announcements." },
  },
  sugar: {
    about: /\b(sugar|ethanol|sugarcane)\b/i,
    up: { name: "Good news for sugar and ethanol", when: /\b(allow\w*|raises?|hikes?|hiked|higher|approv\w*|export quota|increase\w*|blending)\b/i, effects: [g("sugar", "They can sell more, or at better prices.")], changes: "An export ban or a higher cane price." },
    down: { name: "Bad news for sugar and ethanol", when: /\b(ban\w*|curb\w*|restrict\w*|cuts?|lower|fall\w*|shortfall)\b/i, effects: [l("sugar", "They can sell less, or at lower prices.")], changes: "Exports being allowed again." },
  },
  lending: {
    about: /\b(risk weights?|unsecured loans?|lending (norms|rules)|npa|bad loans|personal loans|provisioning)\b/i,
    up: { name: "Easier rules for lenders", when: /\b(eases?|relax\w*|lower\w*|cuts?|reduces?|defer\w*)\b/i, effects: [g("nbfc", "They can lend more with the same money."), g("bank", "They can lend more with the same money.")], changes: "More people failing to repay." },
    down: { name: "Tighter rules or more bad loans", when: /\b(tighten\w*|raises?|higher|rise|rises|rising|curb\w*|stress|surge\w*|increase\w*)\b/i, effects: [l("nbfc", "They can lend less, or lose more on loans."), l("bank", "They can lend less, or lose more on loans.")], changes: "Repayments improving." },
  },
  calls: {
    about: /\b(mobile (tariffs?|plans?|recharge)|telecom tariffs?|recharge (plans?|prices?))\b/i,
    up: { name: "Phone plans getting costlier", when: /\b(hikes?|raises?|costlier|increase\w*|higher)\b/i, effects: [g("telecom", "They earn more from each customer.")], changes: "Customers switching to cheaper plans." },
    down: { name: "Phone plans getting cheaper", when: /\b(cuts?|cheaper|price war|slash\w*)\b/i, effects: [l("telecom", "They earn less from each customer.")], changes: "Prices going back up." },
  },
};

/** Does a headline show this happening, in this direction? The AI's reading must pass this too. */
export const shows = (title: string, key: string, way: Way): boolean => { const d = DRIVERS[key]; return !!d && d.about.test(title) && d[way].when.test(title); };
/** Reading a headline without AI. Null when it is not clear which way it points. */
export function spot(title: string): { key: string; way: Way } | null {
  for (const key of Object.keys(DRIVERS)) {
    const up = shows(title, key, "up"), down = shows(title, key, "down");
    if (key === "rain" || key === "storm") { if (down) return { key, way: "down" }; }
    if (up !== down) return { key, way: up ? "up" : "down" };
  }
  return null;
}

/** "If oil goes up, who gains?" is answered straight from the rulebook. */
export function whatIf(q: string): { key: string; way: Way; side: Side } | null {
  if (!/\b(if|who (gains?|loses?|benefits?)|which|what happens|effect|impact|affect\w*|benefit\w*)\b/i.test(q)) return null;
  // People say "costlier" and "goes up"; headlines say "rises".
  const said = q.replace(/,?\s*\b(who|which|what)\b(?!\s+happens)[^,?]*\b(gains?|loses?|benefits?|rises?|falls?|grow|profit|hurt|affected)\b/gi, " ").replace(/\b(costlier|costly|expensive|go(es)? up|going up|increases?|go(es)? high(er)?|badh\w*)\b/gi, "rises").replace(/\b(cheaper|go(es)? down|going down|comes? down|decreases?|reduces?)\b/gi, "falls")
    .replace(/\b(petrol|fuel|oil)\b(?! price)/gi, "oil price").replace(/\b(interest |repo )?rates?\b(?=.*\bfalls\b)/gi, "repo rate cuts").replace(/\b(interest |repo )?rates?\b(?=.*\brises\b)/gi, "repo rate hikes").replace(/\b(no|less|bad|poor) rains?\b/gi, "drought").replace(/\bgood rains?\b/gi, "good monsoon");
  const hit = spot(said);
  return hit ? { ...hit, side: DRIVERS[hit.key][hit.way] } : null;
}
export type Source = Pick<Evidence, "title" | "source" | "url" | "date">;
