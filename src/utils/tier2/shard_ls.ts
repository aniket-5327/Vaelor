import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Öl Schwarzkümmel",898.0,0.0,0.0,99.8,"Fats & Nuts",100.0],["Læskedrik",12.0,0.2,1.2,0.0,"Carbs",100.0],["L S-Boudins pommes",204.0,12.0,9.1,13.3,"Carbs",100.0],["LS-BOUDIN BL AUX MORILLES X2",271.0,9.2,3.7,24.4,"Carbs",100.0],["LS-Saucisse fumee",281.0,17.2,2.2,22.6,"Carbs",100.0],["LS-Saucisses frankfort",241.0,14.0,2.1,19.7,"Carbs",100.0],["LS saucisses Frankfort x4",241.0,14.0,2.1,19.7,"Carbs",100.0],["LS saucisse Frankfort",241.0,14.0,2.1,19.7,"Carbs",100.0],["LS-saucisse Strasbourg",231.0,15.1,2.3,17.9,"Carbs",100.0],["LS-PIZZA 3 fromages",296.0,11.2,31.7,13.4,"Fast Food / Rest.",100.0],["LS - Chipolatas aux herbes x5",276.0,14.7,1.3,23.5,"Snacks",100.0],["LS Barquette Gratons",715.0,28.0,4.7,65.0,"Carbs",100.0],["LS Saucisson cuit",398.0,15.0,16.0,39.0,"Carbs",100.0],["Ls taboulé",156.0,4.0,18.8,6.7,"Carbs",100.0],["Ls poitrine fumée",250.5,16.8,0.0,20.3,"Carbs",100.0],["L.S.R - Bol Rillettes de canard au magret",341.0,22.0,0.1,28.0,"Carbs",100.0],["LSDH, Sans marque - Lait stérilisé UHT demi-écrémé",46.0,3.2,4.8,1.6,"Dairy",100.0],["LSDH - Lait sterilise UHT demi ecreme",46.0,3.2,4.8,1.6,"Dairy",100.0],["LSDH, Lait Centre-Val de Loire - Lait Demi-Écrémé",46.0,3.2,4.8,1.6,"Dairy",250.0],["LSDH - Le lait de chez nous",46.0,3.3,4.8,1.6,"Dairy",100.0],["LSDH - Lait des éleveurs de la Bresse et du Val de Saône",46.0,3.2,4.8,1.6,"Dairy",100.0],["LSDH - Lait demi-écrémé bio",47.0,3.3,4.8,1.6,"Dairy",100.0],["LSDH, Sans marque - Soja cuisine bio",165.0,2.7,2.4,16.0,"Dairy",100.0],["LSDH, Les Pressés - Orange 100% pur fruit pressé",40.0,0.7,8.7,0.5,"Beverages",100.0],["LSDH - pur jus de POMME bio",44.0,0.2,10.0,0.2,"Carbs",100.0],["LSDH - Pur jus pomme",44.0,0.5,10.0,0.5,"Beverages",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => {
  const food: NIFood = {
    name: t[0],
    cal: t[1],
    pro: t[2],
    carb: t[3],
    fat: t[4],
    category: t[5],
    gramsPerServing: t[6]
  };
  if (t[7] !== undefined && t[7] > 0) {
    food.gramsPerPiece = t[7];
  }
  return food;
});
