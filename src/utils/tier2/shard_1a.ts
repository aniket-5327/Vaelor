import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["1A BEINHEIM",540.0,10.0,21.0,35.0,"Carbs",100.0],["1 apple 20 blueberries",285.7,2.9,74.3,0.0,"Fruits",100.0],["1 Apple + 12 strawberries",233.0,1.7,51.0,0.0,"Fruits",100.0]]`);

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
