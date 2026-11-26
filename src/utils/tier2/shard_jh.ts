import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["J. Higgs - Popcorn Butter",424.2,6.1,48.5,24.2,"Dairy",100.0],["Jhjji",206.0,18.0,12.2,0.0,"Carbs",100.0],["JHL - ORIENTAL STYLE NOODLE",350.9,7.0,80.7,0.9,"Fast Food / Rest.",57.0],["Jhal muri",415.0,0.0,83.0,8.0,"Carbs",100.0]]`);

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
