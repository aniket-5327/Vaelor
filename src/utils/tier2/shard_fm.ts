import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["FME 20 ANS",7.0,0.0,1.7,0.0,"Carbs",100.0],["FMF Ruscio Institute - Elemental Heal Vanilla",364.6,28.1,61.5,0.0,"Carbs",96.0],["FM banana bread - Bb",414.6,3.1,70.1,13.2,"Beverages",40.0],["F Ménard - Bacon",355.9,15.3,0.0,33.9,"Carbs",59.0],["F.M confiseur chocolatier, FM. Confiseur Chocolatier - Papillote",507.0,3.7,61.0,27.0,"Snacks",100.0]]`);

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
