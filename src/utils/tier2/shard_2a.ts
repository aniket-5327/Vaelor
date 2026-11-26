import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["2All butter pian au Raisin",10.0,1.0,1.0,1.0,"Dairy",100.0],["2ameriks - Biscuits de quinoa cookies",510.0,6.0,63.0,24.0,"Snacks",100.0],["2AMERIKS - Granola supergrains",280.0,18.0,46.0,3.0,"Carbs",100.0]]`);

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
