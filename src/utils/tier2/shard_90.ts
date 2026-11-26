import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["90 petites joies",400.0,0.0,85.0,7.5,"Carbs",100.0],["90% Lean 10% Fat Ground Beef Sirloin - The Kelley",190.0,22.0,0.0,11.0,"Protein",553.0],["90g x 4 - Pains Aux Raisins x4",333.0,5.8,49.0,12.0,"Snacks",100.0],["9050 Appenzell, Züger AG - Alte Hexe",412.0,22.0,0.5,36.0,"Carbs",100.0]]`);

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
