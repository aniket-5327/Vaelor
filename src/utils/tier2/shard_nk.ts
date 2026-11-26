import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["NKDLIVING - Erythritol",0.0,0.0,0.0,0.0,"Carbs",100.0],["Náš kraj - HOŘČICE PLNOTUČNÁ",105.0,5.7,6.2,5.5,"Carbs",20.0],["ÉÉN KOP SOEP KIP ml.bentid Energie 174 kJ 41 kcall",41.0,0.5,5.6,1.8,"Carbs",185.0],["Nākotne - Cūkgaļas šķiņķis saimniekam",153.0,18.3,0.5,8.5,"Carbs",10.0]]`);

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
