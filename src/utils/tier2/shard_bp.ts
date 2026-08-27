import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["BP-ER Emergency Food Ration",475.0,8.8,68.6,17.7,"Carbs",100.0],["BPA - La galette sablée",519.0,6.1,62.0,27.0,"Carbs",100.0],["BPA - Galette sablée nature BIO 350g avec fève",487.0,7.8,59.0,24.0,"Snacks",100.0],["Bpolpettone di vitello con verdure",244.0,17.3,0.5,19.4,"Carbs",100.0],["B. Powered Superfood Honey propolis, royal jelly+bee pollen",285.7,0.0,85.7,0.0,"Carbs",100.0],["B - Protein Refresher",346.2,80.8,3.8,0.0,"Protein",26.0],["B Perfect",375.0,50.0,25.0,0.0,"Carbs",100.0],["Bpowerprotein - Buffalos Whey Protein",358.0,67.0,11.0,5.3,"Protein",36.0],["B-power",126.0,24.0,2.8,2.0,"Carbs",36.0],["BPI Sports - Vegan Protein Vanilla",363.6,60.6,21.2,6.1,"Protein",33.0],["BPI Sports - Hydrolyzed Whey Protein - Cinnamon Cereal",433.3,83.3,6.7,6.7,"Protein",30.0],["BPI Sports Best Protein Bar White Chocolate Pretzel",250.0,20.0,32.0,9.0,"Protein",100.0],["Bpi Sports Best Bcaa Shredded - 25 Servings Fruit Punch",0.0,0.0,0.0,0.0,"Fruits",100.0],["Bpi Sports Best Bcaa Shredded",0.0,0.0,0.0,0.0,"Carbs",100.0],["B-PN BARE PERFORMANCE NUTRITION - G.1.M SPORT",177.8,0.0,82.3,0.0,"Fats & Nuts",24.3],["BPN - AC Go Gel",306.2,0.0,75.0,0.0,"Carbs",1.0],["BPN - Go Bar",400.0,8.0,72.0,10.0,"Carbs",50.0],["BPN - G1M Sport",322.6,0.0,80.6,0.0,"Carbs",24.8],["BPN - Whey Protein Isolate",362.5,75.5,9.1,3.0,"Protein",33.1],["Bpn - Flight Performance Amplifier",0.0,0.0,0.0,0.0,"Carbs",18.2],["BPN - Strong greens",328.9,13.2,65.8,0.0,"Carbs",7.6],["Bpn - Electrolytes",9.3,0.0,1.9,0.0,"Carbs",54.0],["BPN - Flight Pre-Workout Blue Raspberry",0.0,0.0,0.0,0.0,"Fruits",14.0],["BPN - WHEY PROTEIN",367.2,70.6,11.3,7.1,"Protein",35.4],["BPN - STRONG FOOD",420.8,35.8,41.2,12.5,"Carbs",100.0],["Bpi - Gouda",346.0,23.0,0.5,28.0,"Carbs",100.0],["Bpack filet poulet +",0.0,0.0,0.0,0.0,"Carbs",100.0],["Bp 1/2 filets poulet 3p +",213.0,28.9,2.1,9.9,"Carbs",100.0],["Bpack ailes poulet +",0.0,0.0,0.0,0.0,"Protein",100.0],["Bpack cuiss poulet dos +",0.0,0.0,0.0,0.0,"Carbs",100.0],["BP4 - Olives farcies poivron",125.0,2.1,1.5,14.4,"Fats & Nuts",100.0],["BPGR - Tartelettes framboises",297.0,3.4,35.0,15.0,"Snacks",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
