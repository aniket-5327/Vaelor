import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["DQ - Blizzard Cake",388.6,4.0,45.7,21.1,"Carbs",175.0],["DQ - Barre Dilly",227.3,3.4,30.7,11.4,"Carbs",88.0],["+d'équilibre",103.0,8.9,12.0,1.6,"Carbs",100.0]]`);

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
