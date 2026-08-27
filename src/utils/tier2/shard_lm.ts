import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["L&M Family Farm, MountainKing - Butter Gold Potatoes",74.3,2.0,17.6,0.0,"Dairy",148.0],["LM Sandwich - EMPANADA DE ATUN LM",270.0,5.9,23.0,17.1,"Fast Food / Rest.",200.0],["L&M - North Carolina Ground Sweet Potatoes",76.9,1.5,17.7,0.0,"Snacks",130.0],["L&M - Sweet Potatoes",76.9,1.5,17.7,0.0,"Snacks",130.0],["L&M NC Grown - Sweet Potatoes",76.9,1.5,17.7,0.0,"Snacks",130.0],["L&M - Sweet potato’s",76.9,1.5,17.7,0.0,"Beverages",130.0],["L-Men - High Protein Whey Protein Cappuccino Flavor",388.9,47.2,36.1,6.9,"Protein",36.0],["L-men gain mass choco 225g",400.0,29.3,60.0,5.3,"Protein",75.0],["L-Men - High Protein Choco Latte",394.7,65.8,18.4,5.3,"Protein",38.5],["Láminas lasaña konjac",7.0,2.0,0.5,1.0,"Carbs",100.0],["LMNT - Watermelon Salt Electrolye",83.3,0.0,16.7,0.0,"Beverages",6.0],["LMNT - Sparkling electrolyte drink",1.5,0.0,0.0,0.0,"Beverages",100.0],["LMNT Sparkling - Pineapple Salt",1.5,0.0,0.3,0.0,"Fruits",340.2],["LMNT Electrolyte Mix",83.3,0.0,16.7,0.0,"Carbs",6.0],["LMNT - ELECTROLYTE DRINK MIX",83.3,0.0,16.7,0.0,"Beverages",6.0],["LMNT - Zero Sugar Hydration",83.3,0.0,16.7,0.0,"Carbs",6.0],["LMNT - Pink Lemonade Electrolyte Drink Mix",83.3,0.0,16.7,0.0,"Beverages",6.0],["LMNT - Lemondade + Iced Tea",83.3,0.0,16.7,0.0,"Beverages",6.0],["LMNT - Pink Lemonade",83.3,0.0,16.7,0.0,"Carbs",6.0],["LMNT - Ice Tea / Lemonade",83.3,0.0,16.7,0.0,"Beverages",6.0],["LMNT - Electrolyte Drink Mix Citrus Salt",83.3,0.0,16.7,0.0,"Beverages",6.0],["LMNT",83.3,0.0,16.7,0.0,"Carbs",6.0],["LMNT - Chocolate Raspberry Electrolyte Drink",83.3,0.0,16.7,0.0,"Beverages",6.0],["LMNT - Chocolate Chai Electrolyte Drink Mix",83.3,0.0,16.7,0.0,"Beverages",6.0],["lm sandwich - sandwich ensalada de atun",253.2,9.3,23.0,10.6,"Protein",150.0],["Lémancet - Fromage au lait de chèvre pasteurisé (21 % MG)",34.8,3.3,5.0,21.0,"Dairy",100.0],["LML Frontscheinwerfer Halogen Für Vespa Merken",0.0,0.0,0.0,0.0,"Carbs",100.0],["L.Muser GMBA Sarntaler - Speck Magro",139.3,22.5,0.5,5.2,"Carbs",150.0],["Láminas de pollo al limón",145.0,15.2,16.7,2.0,"Carbs",100.0],["L'Âme du Terroir - Bordeaux Supérieur 2013",660.1,0.0,0.0,0.0,"Beverages",100.0],["L'Âme du Terroir - Muscadet Sèvre et Maine sur lie 2014",660.1,0.0,0.0,0.0,"Beverages",100.0],["L'Âme du Terroir - Monbazillac 2013",660.1,0.0,0.0,0.0,"Beverages",100.0],["L'Âme du Terroir - Vin de Corse 2013",82.1,0.1,2.6,0.0,"Beverages",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
