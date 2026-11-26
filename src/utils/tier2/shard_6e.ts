import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["6 english muffins",228.0,8.8,45.6,2.6,"Beverages",57.0],["6 english muffins fork split",246.0,8.8,50.9,1.8,"Beverages",57.0],["6 eclairs decongeles",248.0,3.4,29.0,13.0,"Carbs",100.0],["6 Escalopes de Dinde marinées",96.0,22.0,0.0,0.9,"Carbs",100.0],["6 escalopes de dinde extra fines",101.0,24.0,0.5,0.5,"Carbs",100.0],["6 escalopes extra fines",105.0,25.0,0.5,0.5,"Carbs",100.0],["6eclairs 3chocolat 3 cafe",242.0,4.7,31.0,11.0,"Carbs",100.0]]`);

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
