import type { Evidence } from "./types.ts";

/**
 * The rulebook: what usually happens to each industry when something happens in the world.
 * Written by hand and kept in one place so it can be checked. The AI may say which of these
 * an event is; it may not change who gains or loses from it.
 */
export type Way = "up" | "down";
export type Effect = { who: string; way: Way; why: string; /** Usually a big effect, not a small one. */ strong?: boolean };
export type Side = { name: string; /** One plain line on what is going on. */ gist?: string; effects: Effect[]; changes: string; /** Headline words that show it went this way. */ when: RegExp };
export type Driver = { about: RegExp; up: Side; down: Side };
const g = (who: string, why: string): Effect => ({ who, way: "up", why });
const l = (who: string, why: string): Effect => ({ who, way: "down", why });
const G = (who: string, why: string): Effect => ({ ...g(who, why), strong: true });
const L = (who: string, why: string): Effect => ({ ...l(who, why), strong: true });

export const DRIVERS: Record<string, Driver> = {
  cables: {
    about: /\b(copper )?data cables?\b|\bcopper cables?\b/i,
    up: { name: "Extra tax on Chinese data cables", gist: "Cables from China will cost more, so buyers have a reason to switch to Indian makers.", when: /\b(anti-?dumping|dut(y|ies)|tariff|impos\w*|restrict\w*)\b/i, effects: [G("cables", "Chinese cables get costlier, so Indian ones sell more easily.")], changes: "Data cables being only a small part of what most of these companies sell." },
    down: { name: "Cheaper imported cables", when: /\b(scrap\w*|withdraw\w*|remov\w*|cheap|flood)\b/i, effects: [l("cables", "They face cheaper competition.")], changes: "A new duty on imports." },
  },
  waiver: {
    about: /\b(farm(er)?s?.{0,12} loans?|loan waivers?|agri\w* (loans?|npa|gnpa|exposure)|(drought|farmers?) relief (package|scheme))\b/i,
    up: { name: "Farmers repaying on time", when: /\b(repayments? improve\w*|recover(y|ies) improve\w*)\b/i, effects: [g("psubank", "Fewer farm loans go bad.")], changes: "A poor harvest or a new loan waiver." },
    down: { name: "Farm loan relief worries banks", gist: "When a state offers relief on farm loans, many farmers stop repaying while they wait, and banks worry about losses.", when: /\b(waivers?|relief|package|scanner|risks?|worr\w*|exposure|npa|gnpa|settlement)\b/i, effects: [L("psubank", "They hold most of the farm loans."), l("nbfc", "Village borrowers may pay late."), g("tractors", "Farmers freed from old loans can spend again.")], changes: "The state paying banks quickly for the loans it cancels." },
  },
  inflation: {
    about: /\b(inflation|cpi|wpi|price rise)\b/i,
    up: { name: "Prices are rising fast in India", gist: "When everyday prices rise quickly, the RBI may raise interest rates again and families spend less.", when: /\b(hits?|high|higher|rises?|rising|rose|jumps?|surges?|worr\w*|concerns?|fears?|sticky|accelerat\w*|tackle|above|costlier)\b/i, effects: [l("fmcg", "Their own costs rise and shoppers cut back."), l("auto", "Families put off big purchases."), l("nbfc", "Interest rates may go up again.")], changes: "Food and fuel prices cooling down." },
    down: { name: "Price rise is slowing in India", gist: "Slower price rise gives the RBI room to lower interest rates and leaves families with more to spend.", when: /\b(eases?|cools?|slows?|falls?|drops?|lower|softens?|declines?)\b/i, effects: [g("fmcg", "Their costs ease and shoppers spend more."), g("realty", "Interest rates may come down."), g("auto", "Families have more left to spend.")], changes: "Food or oil prices jumping again." },
  },
  chips: {
    about: /\b(memory chips?|chip (prices?|costs?|shortage)|semiconductor (prices?|shortage)|dram)\b/i,
    up: { name: "Memory chips are getting costlier", gist: "AI data centres are buying up memory chips, so phones, TVs and computers cost more to make.", when: /\b(costs? higher|costlier|rise|rises|rising|surge\w*|jump\w*|shortage|soar\w*|hikes?|increase\w*)\b/i, effects: [l("electronics", "Parts cost more, and dearer gadgets sell less.")], changes: "Chip makers adding new supply." },
    down: { name: "Memory chips are getting cheaper", when: /\b(fall\w*|drops?|eases?|cheaper|declin\w*|glut)\b/i, effects: [g("electronics", "Parts cost less.")], changes: "A new shortage." },
  },
  oil: {
    about: /\b(crude|brent|opec|oil prices?)\b/i,
    up: { name: "Oil is getting costlier", gist: "India buys most of its oil from abroad, so costlier oil raises costs for many companies.", when: /\b(rise|rises|rose|jump|jumps|surge|surges|soar|soars|climb|climbs|spike|spikes|gain|gains|higher|rally|supply (cut|fears|disruption)|output cut)\b/i,
      effects: [G("upstream", "They sell oil, so each barrel earns more."), L("omc", "They buy oil and cannot always raise pump prices at once."), L("airlines", "Fuel is one of their biggest costs."), l("paints", "Many paint ingredients are made from oil."), l("tyres", "Synthetic rubber is made from oil.")], changes: "Oil falling back, or a cut in fuel tax." },
    down: { name: "Oil is getting cheaper", gist: "India buys most of its oil from abroad, so cheaper oil lowers costs for many companies.", when: /\b(fall|falls|fell|drop|drops|slip|slips|slide|slides|plunge|plunges|tumble|tumbles|lower|ease|eases|decline|declines)\b/i,
      effects: [G("omc", "They pay less for oil while pump prices often stay the same."), G("airlines", "Fuel, one of their biggest costs, gets cheaper."), g("paints", "Their oil-based ingredients get cheaper."), L("upstream", "They earn less for each barrel they sell.")], changes: "A supply cut or conflict that pushes oil back up." },
  },
  rupee: {
    about: /\brupee\b/i,
    up: { name: "The rupee is getting stronger", gist: "One dollar now buys fewer rupees. That helps companies that import and hurts those that export.", when: /\brupee\b.*\b(gain|gains|rise|rises|strengthen|strengthens|stronger|appreciate|appreciates|recover|recovers|higher|up)\b/i,
      effects: [g("airlines", "Their dollar bills for planes and fuel cost less."), l("it", "They earn in dollars, which convert to fewer rupees."), l("textile", "Their export income converts to fewer rupees.")], changes: "The rupee weakening again." },
    down: { name: "The rupee is getting weaker", gist: "One dollar now costs more rupees. That helps companies that export and hurts those that import.", when: /\brupee\b.*\b(fall|falls|fell|weaken|weakens|weaker|low|slip|slips|drop|drops|depreciate|depreciates|down|slide|slides)\b/i,
      effects: [G("it", "They earn in dollars, which convert to more rupees."), g("pharma", "Large exporters, so dollar income is worth more."), g("textile", "Their export income converts to more rupees."), l("airlines", "Planes and fuel are paid for in dollars."), l("electronics", "Many parts are imported and cost more.")], changes: "The RBI stepping in to support the rupee." },
  },
  rbi: {
    about: /\b(rbi|repo rate|reserve bank of india|monetary policy committee|mpc)\b/i,
    up: { name: "Indian interest rates are going up", gist: "The RBI has made borrowing costlier, so loans for homes, cars and businesses cost more.", when: /\b(hikes?|raises?|raised|increases?|hawkish|higher rates?|tighten\w*)\b/i,
      effects: [L("realty", "Home loans cost more, so fewer people buy."), l("auto", "Vehicle loans cost more."), l("nbfc", "They borrow money to lend it, and that gets costlier.")], changes: "The RBI signalling a pause or a cut." },
    down: { name: "Indian interest rates are coming down", gist: "The RBI has made borrowing cheaper, so loans for homes, cars and businesses cost less.", when: /\b(cuts?|lowers?|lowered|reduces?|dovish|eases?|easing)\b/i,
      effects: [G("realty", "Home loans cost less, so more people can buy."), g("auto", "Vehicle loans cost less."), g("nbfc", "Their own borrowing gets cheaper.")], changes: "Inflation rising, which could stop further cuts." },
  },
  fed: {
    about: /\b(fed|federal reserve|fomc|us (interest )?rates?)\b/i,
    up: { name: "US interest rates are going up", gist: "When US rates rise, foreign investors often move money out of Indian shares and into US bonds.", when: /\b(hikes?|raises?|raised|increases?|hawkish|higher|high-interest)\b/i,
      effects: [l("it", "Their US clients tend to spend less on projects."), l("bank", "Foreign funds often move money from Indian shares to US bonds, and they own a lot of bank shares.")], changes: "Weak US jobs or inflation numbers that make the Fed stop." },
    down: { name: "US interest rates are coming down", gist: "When US rates fall, foreign investors often bring money back to Indian shares.", when: /\b(cuts?|lowers?|lowered|reduces?|dovish|eases?|easing)\b/i,
      effects: [g("it", "Their US clients tend to spend more freely."), g("bank", "Foreign money often returns to Indian shares, and banks get a large part."), g("metal", "A weaker dollar usually lifts metal prices.")], changes: "US inflation rising again." },
  },
  rain: {
    about: /\b(drought|monsoon|rainfall|rain deficit|el ni[nñ]o|la ni[nñ]a|crops?|reservoirs?|water (crisis|shortage|scarcity))\b/i,
    up: { name: "Good rains for farmers", gist: "Good crops leave villages with more money to spend.", when: /\b(normal|above[- ]normal|good|surplus|revival|revives|bumper|record (output|crop))\b/i,
      effects: [G("tractors", "Farmers buy more when crops do well."), g("fertiliser", "More land is planted."), g("fmcg", "Villages have more money to spend.")], changes: "Rains stopping early or flooding fields." },
    down: { name: "Too little rain", gist: "Poor crops leave farmers with less money to spend and to repay loans.", when: /\b(drought|deficit|deficient|weak|below[- ]normal|delayed|poor|scarcity|shortage|crisis|fail\w*|dry)\b/i,
      effects: [L("psubank", "They lend the most to farmers, who may struggle to repay."), L("tractors", "Farmers put off buying when crops fail."), l("fertiliser", "Less land is planted."), l("fmcg", "Villages have less money to spend.")], changes: "Better rain, or a government relief package." },
  },
  storm: {
    about: /\b(cyclones?|floods?|flooding|earthquakes?|landslides?|cloudburst)\b/i,
    up: { name: "Rebuilding after a disaster", gist: "Damaged homes and roads have to be built again.", when: /\b(rebuild\w*|reconstruction|relief package|rehabilitation)\b/i, effects: [g("cement", "Homes and roads need rebuilding.")], changes: "Relief money being delayed." },
    down: { name: "Floods, storm or earthquake", gist: "Damage stops work in the area and brings insurance claims.", when: /./, effects: [L("insurance", "They must pay for damage to homes, vehicles and factories."), l("cement", "Building work stops for a while."), l("travel", "People cancel trips to the area.")], changes: "Damage turning out smaller than feared." },
  },
  tariff: {
    about: /\b(tariffs?|trade (deal|pact|agreement|talks|war)|fta|free trade)\b/i,
    up: { name: "Higher taxes on Indian exports", gist: "Indian goods cost more for foreign buyers, so they may buy less.", when: /\b(impos\w*|hikes?|raises?|threat\w*|new tariffs?|additional|doubles?|slaps?|collapse\w*|stall\w*|trade war)\b/i,
      effects: [l("textile", "Most of what they make is sold abroad."), l("autoparts", "They sell a lot to US and European car makers."), l("seafood", "Most of their shrimp is sold abroad."), l("jewel", "Gems and jewellery are a big export.")], changes: "A trade deal, or a delay in the new taxes." },
    down: { name: "Trade deal or lower taxes on exports", gist: "Indian goods cost less for foreign buyers, so they may buy more.", when: /\b(sign\w*|agree\w*|cuts?|lowers?|eases?|relief|clinch\w*|conclude\w*|finali[sz]e\w*|exempt\w*|deal (done|close)|waive\w*|zero-?duty|duty-?free|opens?)\b/i,
      effects: [g("textile", "Their goods get cheaper for foreign buyers."), g("autoparts", "Easier sales to foreign car makers."), g("seafood", "Most of their shrimp is sold abroad."), g("jewel", "Gems and jewellery are a big export.")], changes: "Talks breaking down, or the final terms leaving these goods out." },
  },
  visa: {
    about: /\b(h-?1b|visa (fee|rule|wage|cap)|outsourcing (tax|bill))\b/i,
    up: { name: "Tougher US visa or outsourcing rules", gist: "Indian IT companies earn most of their money in the US, so US rules on foreign staff raise their costs.", when: /\b(hikes?|raises?|tighten\w*|curb\w*|finalis\w*|finaliz\w*|higher|restrict\w*|ban\w*|fee|tax)\b/i, effects: [L("it", "Sending staff to the US, or doing US work from India, costs more.")], changes: "A court stopping the rule, or exceptions for existing staff." },
    down: { name: "Easier US visa rules", gist: "Indian IT companies earn most of their money in the US, so easier rules lower their costs.", when: /\b(eases?|relax\w*|scrap\w*|block\w*|struck down|withdraw\w*|relief)\b/i, effects: [G("it", "Sending staff to the US costs less.")], changes: "The rule coming back in another form." },
  },
  war: {
    about: /\b(war|conflict|missiles?|airstrikes?|strikes? on|ceasefire|truce|border (tension|clash)|military|invasion|hormuz|red sea)\b/i,
    up: { name: "War or rising tension", gist: "Fighting near oil routes can push up oil prices and stop flights.", when: /\b(attack\w*|strikes?|escalat\w*|war|missiles?|invasion|tension\w*|clash\w*|blockade|closure)\b/i,
      effects: [g("defence", "Governments usually order more equipment."), g("upstream", "Oil often gets costlier in a conflict."), l("airlines", "Closed airspace and costlier fuel."), l("omc", "They pay more if oil jumps."), L("travel", "People put off trips.")], changes: "A ceasefire." },
    down: { name: "Ceasefire or easing tension", gist: "Calmer conditions usually bring oil prices down and travel back.", when: /\b(ceasefire|truce|peace|de-?escalat\w*|withdraw\w*|eases?)\b/i,
      effects: [g("airlines", "Routes reopen and fuel often gets cheaper."), g("travel", "People start booking again."), g("omc", "Oil often gets cheaper."), l("defence", "Hopes of urgent orders fade.")], changes: "Fighting starting again." },
  },
  gold: {
    about: /\bgold\b(?! (loan|medal|etf))/i,
    up: { name: "Gold is getting costlier", gist: "Gold loans become safer for lenders, while jewellery shoppers hold back.", when: /\b(rise|rises|rose|jump|jumps|surge|surges|soar|soars|record|high|climb|climbs|gain|gains|rally)\b/i, effects: [G("goldloan", "The gold they hold against loans is worth more."), l("jewel", "Shoppers buy fewer grams.")], changes: "Gold falling back, or a cut in import duty." },
    down: { name: "Gold is getting cheaper", gist: "Jewellery gets cheaper for shoppers, while gold held against loans is worth less.", when: /\b(fall|falls|fell|drop|drops|slip|slips|slump|slumps|tumble|tumbles|low|plunge|plunges|crash\w*)\b/i, effects: [g("jewel", "More people buy when gold is cheaper."), L("goldloan", "The gold they hold against loans is worth less.")], changes: "Gold rising again." },
  },
  steel: {
    about: /\b(steel (prices?|imports?|duty|makers?|demand|output)|steel|aluminium|copper (prices?|rises?|falls?)|iron ore|metal prices?|safeguard duty)\b/i,
    up: { name: "Metal prices up, or imports held back", gist: "Indian metal makers can charge more, and companies that use metal pay more.", when: /\b(safeguard|anti-?dumping|import duty|rise|rises|surge|surges|jump|jumps|rally|high|hikes?|raises?|higher)\b/i, effects: [G("metal", "They can charge more."), l("auto", "Steel is a big part of what a vehicle costs."), l("electronics", "Copper and steel are big costs for appliances.")], changes: "Duties being removed, or weak demand from China." },
    down: { name: "Metal prices down, or cheap imports", gist: "Indian metal makers earn less, and companies that use metal pay less.", when: /\b(cheap|dumping|fall|falls|fell|drop|drops|slump|slumps|low|lower|glut|oversupply|cuts?)\b/i, effects: [L("metal", "They earn less per tonne."), g("auto", "A big cost gets cheaper.")], changes: "A duty on cheap imports." },
  },
  tax: {
    about: /\b(gst|income tax|tax (cut|relief|slab|hike)|cess|excise)\b/i,
    up: { name: "Higher taxes on goods", gist: "Goods cost more in shops, so people may buy less.", when: /\b(hikes?|raises?|raised|increases?|higher|new cess|impos\w*)\b/i, effects: [l("fmcg", "Goods cost more, so people buy less."), l("auto", "Vehicles cost more.")], changes: "The tax being rolled back or limited to some goods." },
    down: { name: "Lower taxes for buyers", gist: "Goods cost less in shops, so people may buy more.", when: /\b(cuts?|lowers?|lowered|reduces?|relief|slash\w*|exempt\w*)\b/i, effects: [g("fmcg", "Goods get cheaper and people have more to spend."), g("auto", "Vehicles get cheaper."), g("electronics", "ACs and appliances get cheaper.")], changes: "The cut being smaller than people hope." },
  },
  capex: {
    about: /\b(capex|infrastructure|highways?|railways?|metro|smart cit|public works)\b/i,
    up: { name: "More government building work", gist: "New roads, metros and railways bring orders to companies that build them.", when: /\b(approv\w*|clears?|boost\w*|raises?|higher|record|hikes?|sanction\w*|launch\w*|crore)\b/i, effects: [g("capgoods", "They win contracts to build."), g("cement", "Building uses cement."), G("rail", "Railway projects bring orders.")], changes: "Projects being delayed or money not being released." },
    down: { name: "Less government building work", when: /\b(cuts?|slash\w*|lower|delay\w*|slow\w*|reduces?|stall\w*)\b/i, effects: [l("capgoods", "Fewer contracts."), l("cement", "Less building."), l("rail", "Fewer railway orders.")], changes: "Spending picking up again." },
  },
  defence: {
    about: /\b(defence|defense|fighter jets?|warships?|submarines?|drones?|dac)\b/i,
    up: { name: "New defence orders", gist: "More government money for equipment means more work for Indian defence companies.", when: /\b(order\w*|approv\w*|clears?|deal|procure\w*|contract\w*|buy\w*|raises?|higher|boost\w*|export\w*)\b/i, effects: [G("defence", "They supply the armed forces.")], changes: "Orders going to foreign companies, or delays in signing." },
    down: { name: "Defence orders cut or delayed", when: /\b(cuts?|cancel\w*|delay\w*|scrap\w*)\b/i, effects: [L("defence", "Fewer orders.")], changes: "Orders being restarted." },
  },
  green: {
    about: /\b(solar|wind power|wind energy|renewable|green hydrogen|battery storage|clean energy)\b/i,
    up: { name: "Support for solar and wind", gist: "New projects bring orders to companies that make and run solar and wind equipment.", when: /\b(subsid\w*|approv\w*|scheme|boost\w*|targets?|incentive\w*|clears?|tender\w*|order\w*|record)\b/i, effects: [G("renew", "More projects and orders.")], changes: "Support being cut, or projects not getting grid connections." },
    down: { name: "Less support for solar and wind", when: /\b(cuts?|ends?|withdraw\w*|cancel\w*|curtail\w*|slow\w*|glut|delay\w*)\b/i, effects: [L("renew", "Fewer projects and lower prices.")], changes: "New government support." },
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
    up: { name: "More data centres being built", gist: "Data centres need power, backup engines and electrical equipment.", when: /\b(invest\w*|build\w*|plans?|order\w*|crore|billion|expand\w*|deal|approv\w*|set up)\b/i, effects: [G("engines", "Each data centre needs large backup generators."), g("capgoods", "They supply electrical equipment."), g("power", "Data centres use a lot of electricity.")], changes: "Big technology companies cutting back on spending." },
    down: { name: "Data centre plans cut back", when: /\b(cuts?|slow\w*|cancel\w*|pause\w*|scrap\w*|bubble|fears)\b/i, effects: [l("engines", "Fewer backup generators are needed."), l("capgoods", "Fewer equipment orders.")], changes: "New investment announcements." },
  },
  sugar: {
    about: /\b(sugar|ethanol|sugarcane)\b/i,
    up: { name: "Good news for sugar and ethanol", gist: "Sugar mills earn from both sugar and ethanol, which is mixed into petrol.", when: /\b(allow\w*|raises?|hikes?|hiked|higher|approv\w*|export quota|increase\w*|blending)\b/i, effects: [G("sugar", "They can sell more, or at better prices.")], changes: "An export ban or a higher cane price." },
    down: { name: "Bad news for sugar and ethanol", gist: "Less cane, lower prices or new limits leave sugar mills with less to earn.", when: /\b(ban\w*|curb\w*|restrict\w*|cuts?|lower|fall\w*|shortfall)\b/i, effects: [L("sugar", "They can sell less, or at lower prices.")], changes: "Exports being allowed again." },
  },
  lending: {
    about: /\b(risk weights?|unsecured loans?|lending (norms|rules)|npa|bad loans|personal loans|provisioning)\b/i,
    up: { name: "Easier rules for lenders", when: /\b(eases?|relax\w*|lower\w*|cuts?|reduces?|defer\w*)\b/i, effects: [g("nbfc", "They can lend more with the same money."), g("bank", "They can lend more with the same money.")], changes: "More people failing to repay." },
    down: { name: "Tighter rules or more bad loans", when: /\b(tighten\w*|raises?|higher|rise|rises|rising|curb\w*|stress|surge\w*|increase\w*)\b/i, effects: [L("nbfc", "They can lend less, or lose more on loans."), l("bank", "They can lend less, or lose more on loans.")], changes: "Repayments improving." },
  },
  calls: {
    about: /\b(mobile (tariffs?|plans?|recharge)|telecom tariffs?|recharge (plans?|prices?))\b/i,
    up: { name: "Phone plans getting costlier", gist: "Phone companies earn more when plans cost more.", when: /\b(hikes?|raises?|rises?|costlier|increase\w*|higher)\b/i, effects: [G("telecom", "They earn more from each customer.")], changes: "Customers switching to cheaper plans." },
    down: { name: "Phone plans getting cheaper", when: /\b(cuts?|cheaper|price war|slash\w*)\b/i, effects: [L("telecom", "They earn less from each customer.")], changes: "Prices going back up." },
  },
};

/** Each trade deal helps different industries, so each partner has its own list. */
export const PARTNERS: Record<string, { name: string; about: RegExp; side: Omit<Side, "when"> }> = {
  us: { name: "US", about: /\b(us|u\.s\.?|usa|united states|america|american|trump|washington)\b/i, side: { name: "India and US trade deal", gist: "The US will charge less tax on Indian goods, so they cost less for American buyers.",
    effects: [G("textile", "The US is their biggest foreign buyer."), G("seafood", "The US buys most of their shrimp."), g("jewel", "Diamonds and jewellery are a big export to the US."), g("chem", "Their chemicals get cheaper for American factories."), g("autoparts", "American truck and car makers buy from them."), g("it", "Better ties lower the fear of new limits on Indian IT work.")], changes: "The final terms leaving some goods out, or the US raising taxes again." } },
  eu: { name: "Europe", about: /\b(eu|european|europe|brussels)\b/i, side: { name: "India and Europe trade deal", gist: "Most Indian goods can enter Europe without extra tax, and European cars and wine get cheaper here.",
    effects: [G("textile", "Their clothes lose an extra tax that Bangladesh does not pay."), G("shoes", "Europe is the biggest buyer of Indian leather goods."), g("seafood", "Shrimp gets cheaper for European shops."), g("chem", "Easier sales to European factories."), g("pharma", "Easier sales of medicines in Europe."), l("auto", "Costly European cars get cheaper here. Small cars are mostly protected.")], changes: "European parliaments taking long to approve it, or strict rules on quality and pollution." } },
  uk: { name: "UK", about: /\b(uk|britain|british|united kingdom)\b/i, side: { name: "India and UK trade deal", gist: "Most Indian goods can enter Britain without extra tax.",
    effects: [G("textile", "Their clothes get cheaper for British shops."), g("shoes", "Leather goods get cheaper for British shops."), g("seafood", "Shrimp gets cheaper for British shops."), g("autoparts", "Easier sales to British car makers.")], changes: "Delays in approving the deal." } },
  canada: { name: "Canada", about: /\b(canada|canadian)\b/i, side: { name: "India and Canada trade deal", gist: "Indian goods pay less tax in Canada, a smaller market than the US or Europe.",
    effects: [g("textile", "Their clothes get cheaper for Canadian shops."), g("metal", "More Indian steel can enter Canada."), g("capgoods", "Machinery enters without extra tax."), g("it", "Business visas get quicker.")], changes: "The deal taking long to start." } },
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
