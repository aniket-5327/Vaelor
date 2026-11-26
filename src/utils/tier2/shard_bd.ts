import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["BD - Dates Molasses",308.0,1.0,75.0,0.2,"Carbs",100.0],["Bédouin - Labneh",163.6,9.1,14.5,8.2,"Carbs",55.0],["BDG+, Bretagne Desserts - Galettes Pur Beurre",488.0,4.7,73.7,19.2,"Snacks",19.0],["Büdner Bergkäse rezent",401.0,0.0,0.0,33.0,"Carbs",100.0]]`);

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
