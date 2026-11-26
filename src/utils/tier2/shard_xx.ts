import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["XXX Hot Sauce",0.0,0.0,0.0,0.0,"Carbs",100.0],["XXL Nutrition - Natural energy bar",374.2,5.6,60.8,10.8,"Fats & Nuts",50.0],["XXL Nutrition - Whey Hydro Banana",369.0,88.0,1.8,2.6,"Protein",30.0],["XXL NUTRITION - Perfect Whey Protein",160.1,31.4,3.0,2.5,"Protein",40.0],["Xx energy",0.0,0.0,0.0,0.0,"Carbs",100.0],["XXL Myogainer",377.0,15.0,77.0,0.8,"Carbs",100.0],["Xxl nutrition - Protein whey isolate banana flavor",365.0,89.4,3.9,0.3,"Protein",30.0],["Xxl Choco",524.0,21.2,32.6,39.0,"Carbs",100.0],["XXL Nutrition - Protein bites",462.0,39.2,23.2,22.0,"Protein",100.0],["Xxl protein chips paprika",362.0,40.0,19.6,10.2,"Protein",100.0],["Xxl barre",355.0,50.0,21.0,11.0,"Carbs",100.0],["XXL Sticks",397.0,12.0,74.0,5.7,"Carbs",100.0],["XXL Wraps",281.0,7.8,52.0,3.7,"Carbs",100.0],["Xxl escalope de porc panée",233.0,15.0,16.0,12.0,"Carbs",100.0],["Xxl - Pop corn",443.0,7.0,71.0,12.9,"Carbs",100.0],["XXL VILLA GUSTO - Hörnchen",370.0,13.0,74.0,1.6,"Carbs",100.0],["XXL WAFFEL MIX EIMER",383.0,3.1,73.1,8.5,"Carbs",100.0],["XXL Schnitzel Wiener Art",207.0,16.0,15.0,9.0,"Carbs",100.0],["XXL - Schweine Schnitte Art Cordon Bleu",225.0,13.0,16.0,12.0,"Carbs",100.0]]`);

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
