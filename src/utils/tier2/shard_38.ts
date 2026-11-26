import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Кисело мляко Родопчанка 3.8%",70.0,3.4,5.6,3.8,"Dairy",100.0],["38th street snacks - Okra Chips",535.7,10.7,50.0,35.7,"Snacks",28.0],["טרה - שמנת לקצפת 38%",360.0,2.2,2.4,38.0,"Carbs",100.0],["38367 STEAKS HACHES SURGELES HALAL RONDS 60 X100G",215.0,20.0,0.0,15.0,"Protein",100.0]]`);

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
