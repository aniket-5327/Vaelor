import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Szamam - Spaghetti bolognese",116.0,5.8,17.0,2.6,"Beverages",400.0],["Szafi - Kása",325.0,12.5,58.4,3.0,"Carbs",50.0],["Szamamm - Kotlet de Volaille",115.0,6.4,9.1,5.4,"Protein",100.0],["Szechuan Sauce",233.3,0.7,63.3,0.0,"Carbs",100.0],["Szechuen - Radis piment filament",250.0,5.0,30.0,0.0,"Beverages",100.0],["Szalámj",520.0,24.0,0.5,47.0,"Carbs",100.0],["Szamamm - Kotlet Drobiowy",101.0,6.5,9.4,3.7,"Carbs",100.0],["Szam Aż - Minestrone",36.0,1.4,6.0,0.7,"Carbs",100.0],["Szam Amm - Naleśniki Z Serem",159.0,8.0,26.0,2.2,"Carbs",300.0],["Szam amm - Gnocchi with Chicken",134.0,9.0,16.0,3.7,"Protein",400.0],["SZ - Crema spalmabile uguale alla nutella",436.0,9.6,60.0,24.0,"Snacks",15.0],["Szynka krucha",126.0,24.0,0.5,3.4,"Carbs",12.0],["Szihn - Brioche Burger Buns",243.5,7.1,51.3,4.8,"Beverages",100.0],["Szubryt - Pork Sausage",234.0,11.0,3.0,20.0,"Protein",100.0],["Szubryt - Paróweczki po góralsku z cielęciną",230.0,13.0,0.4,20.0,"Carbs",100.0],["Szekely Falat - Ceafă De Mangaliță",314.0,14.9,0.5,28.3,"Carbs",300.0],["Szammam - Spaghetti carbonara",138.0,6.3,16.0,5.0,"Carbs",400.0],["Szilvas gomboc",200.0,4.8,42.0,0.6,"Carbs",100.0],["Sziléziai kolbász",245.0,15.0,1.3,20.0,"Carbs",100.0],["Szajek - Kotlet Wiosenny",244.0,18.0,8.0,15.0,"Carbs",100.0],["Szynka od szwagra",194.0,19.0,0.3,13.0,"Carbs",100.0],["Szynka z karczmy",123.0,22.0,0.9,3.5,"Carbs",100.0],["Szekely Falat - Cârnați Csabai Afumați",462.0,18.1,2.2,41.9,"Carbs",100.0],["Szynka dziadkowa",128.0,25.0,0.7,2.8,"Carbs",15.0],["Szeletelt purpur kenyér",195.0,8.8,29.0,3.3,"Carbs",100.0],["Szendvicskrém",187.0,6.0,3.5,16.0,"Carbs",80.0]]`);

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
