import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["X - Baloney Poulet",180.0,12.0,7.0,12.0,"Carbs",100.0],["X-box",466.7,10.0,66.7,16.7,"Carbs",100.0],["Xbox - Energie",322.0,50.9,10.7,5.1,"Carbs",30.0],["XBody premium figur caesin",380.0,90.9,1.4,1.2,"Protein",100.0],["XBrain - Whey Isolate",364.0,88.0,2.0,0.2,"Protein",25.0],["Xbox gateau de fête",417.0,2.8,64.5,15.6,"Beverages",100.0],["X - Buchette jambon Macédoine",83.0,6.7,2.9,4.2,"Carbs",100.0]]`);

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
