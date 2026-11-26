import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Vvvfbdb",200.0,63.0,17.0,0.0,"Carbs",100.0],["Váš výběr - Pudingový krém se šlehačkou",95.0,2.8,16.0,2.0,"Carbs",200.0],["Váš Výběr - Ementál Strouhaný",368.0,29.0,0.0,28.0,"Carbs",100.0],["Váš Výběr - Fries",137.0,2.4,22.0,4.5,"Fast Food / Rest.",100.0]]`);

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
