import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["1% lowfat mmmmilk",42.0,3.3,5.0,1.0,"Dairy",240.0],["1% lowfat milk",40.0,3.2,4.8,1.0,"Dairy",100.0],["1l. Classico Olive Oil",822.0,0.0,0.0,91.0,"Fats & Nuts",100.0],["1L Vinaigre Vin",22.0,0.3,0.3,0.2,"Carbs",100.0],["1L Huile Colza / Tournesol Clairor",828.0,0.1,0.1,92.0,"Fats & Nuts",100.0],["1L Sirop Citron Blanc Giffard",262.0,0.0,64.0,0.0,"Carbs",100.0],["1L Vinaigre Xeres 7? En Cuisine",27.0,0.2,1.0,0.0,"Carbs",100.0],["1L Huile Tournesol Clairor",828.0,0.0,0.0,92.0,"Fats & Nuts",100.0],["1L Huile Arachide Clairor",828.0,0.0,0.0,92.0,"Fats & Nuts",100.0],["1L Sorbet Framboise Avec Morceaux Grand Jury",113.0,0.0,27.0,0.0,"Carbs",100.0]]`);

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
