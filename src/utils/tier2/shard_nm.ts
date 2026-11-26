import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Nöm - Cottage Cheese Natur",67.0,11.8,2.8,0.9,"Dairy",215.0],["Nöm - Peanut choc",65.0,10.0,4.9,0.5,"Fats & Nuts",100.0],["Nämlich - Naturjoghurt 1% fett",39.0,3.6,4.0,1.0,"Carbs",100.0],["Næmt - Spicy kyllingesalat",113.0,5.0,9.2,5.9,"Carbs",400.0],["NM - Whey proteínas",327.5,70.0,9.2,1.3,"Protein",30.0],["Nöm AG - Milch drink",73.0,3.4,9.7,2.2,"Dairy",100.0]]`);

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
