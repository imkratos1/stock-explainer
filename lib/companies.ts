/** What each company does, in one plain line. General knowledge that rarely changes; no figures, so nothing here goes stale quickly. */
const RAW = `
TCS|India's largest IT company. It builds and runs software for big companies, mostly in the US and Europe.
INFY|Builds and runs software and computer systems for big companies around the world.
HCLTECH|Runs computer systems and builds software for companies abroad.
WIPRO|An IT services company that earns most of its money from clients abroad.
TECHM|An IT company best known for work with phone and telecom companies.
LTM|The IT services company of the L&T group, with clients mostly in the US.
PERSISTENT|Writes software for technology, health and finance companies.
COFORGE|An IT company working mainly for airlines, insurers and banks.
MPHASIS|An IT company that works mostly for American banks and lenders.
KPITTECH|Writes the software that runs inside cars, for the world's car makers.
HDFCBANK|India's largest private bank. It takes deposits and gives home, car, personal and business loans.
ICICIBANK|One of India's largest private banks, lending to families and businesses.
AXISBANK|A large private bank lending to families and businesses.
KOTAKBANK|A large private bank that also runs insurance, mutual funds and share broking.
INDUSINDBK|A private bank known for vehicle loans and small loans in villages.
FEDERALBNK|A private bank based in Kerala, with many customers who work abroad.
IDFCFIRSTB|A younger private bank focused on loans to ordinary people.
YESBANK|A private bank rebuilding itself after it was rescued in 2020.
SBIN|India's largest bank, owned mostly by the government. It lends to everyone from farmers to big companies.
BANKBARODA|A large government bank with branches in India and abroad.
PNB|One of the largest government banks, strongest in north India.
CANBK|A large government bank, strongest in south India.
UNIONBANK|A large government bank.
INDIANB|A government bank based in Chennai.
BANKINDIA|A government bank based in Mumbai.
MAHABANK|A government bank based in Pune. Much of its lending is in Maharashtra.
BAJFINANCE|Gives small loans for phones, appliances and personal needs, and loans to small businesses.
CHOLAFIN|Gives loans mostly for trucks, tractors and cars, and against homes.
SHRIRAMFIN|India's biggest lender for used trucks.
M&MFIN|Gives vehicle and tractor loans, mostly in villages and small towns.
LTF|Gives loans to farmers, two-wheeler buyers and home buyers.
SUNDARMFIN|A long-running vehicle loan company based in Chennai.
MUTHOOTFIN|Gives loans against gold jewellery. The largest in this business.
MANAPPURAM|Gives loans against gold jewellery, and small loans in villages.
LICI|India's largest life insurance company, owned mostly by the government.
SBILIFE|Sells life insurance, largely through State Bank of India branches.
HDFCLIFE|Sells life insurance and pension plans.
ICICIGI|Sells car, health and other general insurance.
STARHEALTH|Sells health insurance.
GICRE|The government's reinsurance company: it insures other insurance companies.
MARUTI|India's largest car maker, known for small and family cars.
M&M|Makes SUVs such as the Scorpio and Thar, and more tractors than anyone in India.
TMPV|Makes Tata cars and owns Jaguar Land Rover.
BAJAJ-AUTO|Makes motorcycles and three-wheelers, and exports a large share of them.
TVSMOTOR|Makes scooters and motorcycles, including electric ones.
EICHERMOT|Makes Royal Enfield motorcycles, and trucks with Volvo.
HEROMOTOCO|One of the world's largest makers of motorcycles and scooters.
BOSCHLTD|Makes fuel systems and electronic parts for vehicles.
MOTHERSON|Makes wiring, mirrors and plastic parts for car makers around the world.
BHARATFORG|Makes heavy forged metal parts for trucks, cars, oil equipment and defence.
UNOMINDA|Makes switches, lights, horns and wheels for cars and bikes.
SONACOMS|Makes gears and motors for cars, including electric cars.
EXIDEIND|Makes batteries for vehicles, inverters and industry.
MRF|India's largest tyre maker.
BALKRISIND|Makes tyres for tractors and mining machines, mostly for sale abroad.
APOLLOTYRE|Makes tyres for trucks and cars in India and Europe.
CEATLTD|Makes tyres for bikes, cars and trucks.
JKTYRE|Makes tyres, with a strong place in truck tyres.
ESCORTS|Makes tractors and cranes with Japan's Kubota.
SUNPHARMA|India's largest medicine maker, selling in India, the US and many other countries.
DRREDDY|Makes lower-cost copies of medicines, with the US as a key market.
CIPLA|Makes medicines, known for treatments for breathing problems.
LUPIN|Makes medicines, with the US and India as its main markets.
AUROPHARMA|Makes lower-cost medicines, sold mostly in the US and Europe.
DIVISLAB|Makes the raw ingredients of medicines for drug companies worldwide.
ZYDUSLIFE|Makes medicines and vaccines, with a large US business.
TORNTPHARM|Makes medicines for long-term illnesses, sold mainly in India and Brazil.
GLENMARK|Makes skin and breathing medicines for India and abroad.
BIOCON|Makes insulin and other medicines grown from living cells.
APOLLOHOSP|Runs India's largest hospital chain, along with pharmacies.
MAXHEALTH|Runs large hospitals, mostly around Delhi and Mumbai.
FORTIS|Runs hospitals and a chain of test labs.
MEDANTA|Runs the Medanta hospitals in north India.
HINDUNILVR|Makes soap, shampoo, detergent and tea: Surf, Dove, Lux, Red Label.
ITC|Earns most of its profit from cigarettes, and also sells Aashirvaad flour, biscuits and paper.
NESTLEIND|Makes Maggi, Nescafe, KitKat and baby food.
BRITANNIA|Makes biscuits, bread and dairy products.
DABUR|Makes Ayurvedic and everyday products such as honey, hair oil and Real juice.
TATACONSUM|Sells Tata Tea, Tata Salt and packaged foods.
MARICO|Makes Parachute coconut oil and Saffola.
GODREJCP|Makes soap, hair colour and mosquito repellents such as Good Knight.
COLPAL|Makes Colgate toothpaste and toothbrushes.
VBL|Makes and bottles Pepsi drinks in India and parts of Africa.
DIXON|Makes phones, TVs and washing machines for other brands.
HAVELLS|Makes fans, switches, wires and Lloyd appliances.
VOLTAS|A Tata company and one of India's largest sellers of air conditioners.
BLUESTARCO|Makes air conditioners and cooling systems for homes, shops and offices.
LGEINDIA|Sells LG refrigerators, washing machines, TVs and air conditioners in India.
AMBER|Makes air conditioners and their parts for other brands.
CROMPTON|Makes fans, lights, pumps and kitchen appliances.
WHIRLPOOL|Makes refrigerators and washing machines.
TATASTEEL|Makes steel in India, the UK and the Netherlands.
JSWSTEEL|One of India's largest steel makers.
HINDALCO|Makes aluminium and copper, and owns Novelis in the US.
VEDL|A mining and metals group.
SAIL|The government's steel company.
JINDALSTEL|Makes steel for construction, railways and industry.
NMDC|The government's iron ore mining company.
NATIONALUM|The government's aluminium company, in Odisha.
HINDZINC|India's main producer of zinc, and a large producer of silver.
ULTRACEMCO|India's largest cement maker.
AMBUJACEM|A large cement maker owned by the Adani group.
SHREECEM|A large cement maker, strongest in north India.
ACC|A long-running cement maker owned by the Adani group.
DALBHARAT|A cement maker strong in the south and east.
JKCEMENT|Makes grey and white cement and wall putty.
RAMCOCEM|A cement maker strongest in south India.
DLF|India's largest builder, known for homes and offices in Gurugram.
LODHA|Builds homes, mostly in and around Mumbai.
GODREJPROP|Builds homes in large cities.
PRESTIGE|Builds homes, offices and malls, mainly in Bengaluru.
OBEROIRLTY|Builds high-end homes and offices in Mumbai.
PHOENIXLTD|Owns and runs large shopping malls.
BRIGADE|Builds homes and offices, mainly in Bengaluru and Chennai.
SOBHA|Builds homes, mainly in Bengaluru.
LT|India's largest engineering company. It builds roads, metros, plants and defence equipment.
SIEMENS|Makes electrical and automation equipment for factories, railways and buildings.
ABB|Makes electrical equipment, motors and robots for factories.
BHEL|The government's maker of power plant equipment.
CGPOWER|Makes motors, transformers and railway equipment, and is entering chip packaging.
THERMAX|Makes boilers and cleaner-energy equipment for factories.
KEC|Builds power lines, in India and abroad.
KPIL|Builds power lines, buildings, water and railway projects.
HAL|The government's maker of fighter aircraft and helicopters.
BEL|The government's maker of radars and defence electronics.
MAZDOCK|The government's shipyard that builds warships and submarines.
BDL|The government's maker of missiles.
COCHINSHIP|A government shipyard that builds and repairs ships, including naval ships.
GRSE|A government shipyard in Kolkata that builds warships.
SOLARINDS|Makes industrial explosives, ammunition and rockets. It has nothing to do with solar power.
DATAPATTNS|Makes electronics for radars and missiles.
IRFC|Borrows money to buy trains and leases them to Indian Railways.
RVNL|Builds railway projects for the government.
IRCON|Builds railways, roads and bridges.
RITES|Gives engineering advice for railways and exports trains.
RAILTEL|Runs phone and internet cables along railway tracks.
TITAGARH|Makes railway wagons and metro coaches.
JWL|Makes railway wagons and brakes.
NTPC|India's largest power producer, owned mostly by the government. Most of its power comes from coal.
POWERGRID|Owns most of India's long-distance power lines.
ADANIPOWER|One of India's largest private producers of coal power.
TATAPOWER|Makes and supplies electricity, and puts up rooftop solar.
JSWENERGY|Makes electricity from coal, water, wind and sun.
NHPC|The government's hydropower company.
SJVN|A government company that makes hydropower and solar power.
ADANIGREEN|One of India's largest solar and wind power producers.
NTPCGREEN|The solar and wind company of NTPC.
SUZLON|Makes and looks after wind turbines.
WAAREEENER|India's largest maker of solar panels, with sales in the US too.
PREMIERENE|Makes solar cells and panels.
INOXWIND|Makes and sets up wind turbines.
IOC|India's largest oil refiner and petrol pump company, owned mostly by the government.
BPCL|A government oil refiner that runs Bharat Petroleum pumps.
HINDPETRO|A government oil refiner that runs HP pumps.
CHENNPETRO|Runs an oil refinery in Chennai.
MRPL|Runs an oil refinery in Mangaluru.
ONGC|The government's company that finds and pumps most of India's own oil and gas.
OIL|A government company that finds and pumps oil and gas, mostly in Assam.
INDIGO|Runs IndiGo, India's largest airline.
INDHOTEL|Runs the Taj hotels.
ITCHOTELS|Runs ITC hotels.
EIHOTEL|Runs the Oberoi and Trident hotels.
LEMONTREE|Runs mid-priced hotels.
CHALET|Owns large hotels, many run by Marriott.
IRCTC|Sells railway tickets online and runs food on trains.
ASIANPAINT|India's largest paint maker.
BERGEPAINT|India's second-largest paint maker.
KANSAINER|Makes paint for homes and is a big supplier to car makers.
SRF|Makes special chemicals, cooling gases and packaging films.
PIIND|Makes farm chemicals, mostly for companies abroad.
UPL|Sells crop-protection chemicals to farmers around the world.
TATACHEM|Makes soda ash, used in glass and detergent, in India, the US and Africa.
NAVINFLUOR|Makes special chemicals that contain fluorine.
DEEPAKNTR|Makes basic chemicals used in dyes, plastics and medicines.
AARTIIND|Makes chemicals used in farm products, medicines and dyes.
COROMANDEL|Makes fertilisers and crop chemicals, strongest in the south.
CHAMBLFERT|Makes urea fertiliser in Rajasthan.
FACT|A government fertiliser company in Kerala.
GNFC|Makes fertilisers and chemicals in Gujarat.
PARADEEP|Makes phosphate fertilisers in Odisha and Goa.
RCF|A government fertiliser company in Mumbai.
NFL|A government company that makes urea.
BALRAMCHIN|One of India's largest sugar makers. It also makes ethanol.
TRIVENI|Makes sugar, ethanol and turbines-related gears.
RENUKA|Makes and refines sugar and makes ethanol.
DALMIASUG|Makes sugar, ethanol and power.
BAJAJHIND|Makes sugar and ethanol in Uttar Pradesh.
KPRMILL|Makes yarn, fabric and ready clothes for export, and some sugar.
GOKEX|Makes ready clothes, mostly for American brands.
PGIL|Makes ready clothes for American and European brands.
WELSPUNLIV|Makes towels and bedsheets, mostly for American shops.
VTL|Makes yarn and fabric.
ARVIND|Makes denim, fabrics and clothes.
TRIDENT|Makes towels, bedsheets, yarn and paper.
ICIL|Makes bedsheets, mostly for American shops.
AVANTIFEED|Makes shrimp feed and exports frozen shrimp, mostly to the US.
APEX|Exports frozen shrimp, mostly to the US and Europe.
WATERBASE|Makes shrimp feed.
METROBRAND|Runs Metro and Mochi shoe shops.
BATAINDIA|Makes and sells Bata shoes.
RELAXO|Makes low-priced footwear such as Hawaii, Flite and Sparx.
CAMPUS|Makes sports shoes.
MIRZAINT|Makes leather shoes, mostly for export.
POLYCAB|India's largest maker of wires and cables. It also makes fans and lights.
KEI|Makes power cables for homes, factories and power lines.
RRKABEL|Makes house wires, cables and fans.
FINCABLES|Makes electrical and communication cables.
STLTECH|Makes optical fibre and data cables.
BIRLACABLE|Makes optical fibre and copper communication cables.
TITAN|Sells Tanishq jewellery, Titan watches and eyewear.
KALYANKJIL|Runs Kalyan Jewellers shops in India and the Gulf.
SENCO|Runs jewellery shops, strongest in east India.
RAJESHEXPO|Refines gold and makes jewellery.
BHARTIARTL|Runs Airtel, one of India's two largest phone networks, and networks in Africa.
IDEA|Runs the Vi phone network. It carries very large debts.
INDUSTOWER|Owns phone towers and rents them to phone companies.
HFCL|Makes optical fibre and telecom equipment.
KIRLOSENG|Makes diesel engines and generators used as backup power by homes, farms, factories and data centres.
CUMMINSIND|Makes diesel and gas engines and generators, many for backup power.
RELIANCE|Runs Jio phones, Reliance shops, and one of the world's largest oil refineries.
ADANIENT|The Adani group's main company: airports, coal trading, roads and new businesses.
ADANIPORTS|Runs India's largest private ports.
JIOFIN|Reliance's new finance company, offering loans, payments and mutual funds.
GAIL|Moves and sells natural gas through India's largest pipeline network.
PETRONET|Imports liquid gas by ship and turns it back into gas.
IGL|Supplies CNG and cooking gas in and around Delhi.
MTNL|A government phone company in Delhi and Mumbai with very large debts. It is selling land to repay them.
COALINDIA|Digs most of India's coal. Owned mostly by the government.
ETERNAL|Runs Zomato food delivery and Blinkit quick delivery.
TRENT|Runs Zudio and Westside clothing shops for the Tata group.
DMART|Runs DMart low-price supermarkets.
GRASIM|Makes cloth fibre and chemicals, owns most of UltraTech Cement and has started making paint.
BAJAJFINSV|Owns most of Bajaj Finance and runs insurance companies.
KAYNES|Makes electronic circuit boards for cars, railways and industry.
TATAELXSI|Designs software and electronics for cars, TV and health companies.
`;
export const DOES: Record<string, string> = Object.fromEntries(RAW.trim().split("\n").map((l) => { const i = l.indexOf("|"); return [l.slice(0, i), l.slice(i + 1)]; }));

/** What usually moves each industry, and what to look at in its results. */
export type Guide = { helps: string; hurts: string; look: string };
const g = (helps: string, hurts: string, look: string): Guide => ({ helps, hurts, look });
export const GUIDE: Record<string, Guide> = {
  it: g("More spending by American companies, a weaker rupee, big new contracts.", "A slow US economy, tougher US visa rules, AI doing work people used to do.", "New contracts won, and what the company says about next year."),
  bank: g("People borrowing more and repaying on time.", "Loans going bad, and having to pay more for deposits.", "How many loans have gone bad, and the gap between what it earns on loans and pays on deposits."),
  psubank: g("Government spending, more borrowing, old bad loans being recovered.", "Farm loan waivers, droughts and bad loans to big companies.", "How many loans have gone bad, and recoveries of old ones."),
  nbfc: g("Falling interest rates and people buying vehicles and gadgets.", "Rising interest rates, tighter RBI rules, people missing payments.", "Loan growth and missed payments."),
  goldloan: g("Rising gold prices and tight bank lending.", "A sharp fall in gold, or stricter RBI rules.", "How much it has lent and how far gold has moved."),
  insurance: g("More people buying cover and tax benefits.", "Large claims, or tax benefits being removed.", "New policies sold and claims paid."),
  auto: g("Lower loan rates, good rains, popular new models, festival buying.", "Costly steel and petrol, higher loan rates, weak village income.", "Monthly sales, published on the first days of each month."),
  autoparts: g("Car makers producing more, at home and abroad.", "US and European car makers cutting production, or new import taxes there.", "Orders from car makers and sales abroad."),
  tyres: g("Cheap oil and rubber, more vehicles on the road.", "Costly rubber and oil.", "Rubber and oil prices, and whether tyre prices went up."),
  tractors: g("Good rains and good crop prices.", "Drought and low farm income.", "Monthly tractor sales and rainfall."),
  pharma: g("New approvals in the US, a weaker rupee, steady sales in India.", "US factory warnings and falling medicine prices there.", "US sales, and inspection reports by the US regulator."),
  hospitals: g("More beds, more patients with insurance.", "Government price limits on treatment.", "Beds filled and earnings per bed."),
  fmcg: g("Good rains, lower taxes, cheap palm oil and packaging.", "Costly ingredients and families cutting back.", "Whether it sold more packs, not only at higher prices."),
  electronics: g("Hot summers, lower taxes, government support for local factories.", "Costly chips and copper, or a cool summer.", "Sales in the summer months and the cost of parts."),
  metal: g("High metal prices, duties on cheap imports, demand from China.", "Cheap Chinese metal and costly coal.", "Metal prices and the profit on each tonne."),
  cement: g("New roads and homes, and higher cement prices.", "Costly fuel, heavy rains, too many new plants.", "Cement prices and the profit on each tonne."),
  realty: g("Lower home loan rates and rising incomes.", "Higher home loan rates and delayed approvals.", "New home bookings and debt."),
  capgoods: g("Government and company spending on new projects.", "Delayed projects and late payments.", "New orders won and work in hand."),
  engines: g("New data centres, factories and building work that need backup power.", "Costly metal and fuel, cuts in building work, or stricter pollution rules.", "Generator sales, the cost of materials and the share of sales kept as profit."),
  defence: g("New government orders and exports.", "Delays in orders and deliveries.", "New orders won and work in hand."),
  rail: g("More railway spending in the Budget.", "Spending cuts and slow payments.", "The Budget on 1 February and new orders."),
  power: g("Hot weather, new factories and data centres.", "Costly coal and states paying late.", "Electricity demand and new plants."),
  renew: g("Government targets and cheaper equipment.", "No grid connection, falling tariffs and rule changes.", "New projects finished and orders in hand."),
  omc: g("Cheap oil while pump prices stay the same.", "Costly oil while pump prices are held down.", "The oil price, and government decisions on pump prices."),
  upstream: g("High oil and gas prices.", "Falling oil prices and extra government taxes.", "The oil price and how much it produced."),
  airlines: g("Cheap fuel, full planes and a strong rupee.", "Costly fuel, a weak rupee and closed airspace.", "Seats filled and the fuel price."),
  travel: g("Holidays, weddings and business events.", "Scares that stop travel, such as conflict or disease.", "Room prices and rooms filled."),
  paints: g("Cheap oil, good monsoon and festival painting.", "Costly oil and price wars with new rivals.", "How much more paint it sold, and discounts."),
  chem: g("Factories abroad buying from India instead of China.", "Cheap Chinese chemicals.", "Prices of its main products."),
  fertiliser: g("Good rains and government support paid on time.", "Costly gas and cuts in support.", "Rainfall and the government's payment rates."),
  sugar: g("Higher sugar prices, exports allowed, better ethanol rates.", "Export bans and higher cane prices set by the government.", "Government decisions on exports and ethanol."),
  textile: g("Trade deals, cheap cotton and a weaker rupee.", "Taxes on Indian clothes abroad and costly cotton.", "Orders from US and European brands, and cotton prices."),
  seafood: g("Trade deals and higher shrimp prices.", "US taxes on shrimp and disease in farms.", "Shrimp exports to the US."),
  shoes: g("Lower taxes on shoes, festivals and weddings, trade deals.", "Costly leather and rubber, and families cutting back.", "Sales at shops open for more than a year."),
  cables: g("New homes, power lines and data centres.", "Swings in copper prices and new rivals.", "How much more cable it sold, and copper prices."),
  jewel: g("Weddings, festivals and steady gold prices.", "Sharp rises in gold and higher import duty.", "Sales in festival and wedding months."),
  telecom: g("Costlier phone plans and more data use.", "Price wars and heavy debts.", "Earnings per customer."),
};
