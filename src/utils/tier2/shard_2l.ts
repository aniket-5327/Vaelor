import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["2L 7up",39.4,0.0,10.4,0.0,"Beverages",100.0],["2% lowfat yogurt",66.0,4.8,6.6,2.2,"Dairy",227.0],["2% low-fat yogurt",65.0,3.8,9.3,1.9,"Dairy",236.0],["2% low-fat yogurt sweetened",62.0,3.3,7.9,2.1,"Dairy",226.8],["2 élairs parfum vanille",250.0,4.4,32.0,11.0,"Carbs",100.0]]`);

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
