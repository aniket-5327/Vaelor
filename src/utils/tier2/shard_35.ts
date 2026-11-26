import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["3.5% milk",64.0,3.2,4.8,3.2,"Dairy",100.0],["35% Whipping Cream",300.0,2.0,6.7,33.3,"Dairy",100.0],["35% organic jersey whipping cream",340.0,2.0,0.0,36.7,"Dairy",100.0],["35 cal greens",9.9,0.3,4.5,0.0,"Carbs",100.0],["3560071231057",539.0,6.0,60.0,30.0,"Carbs",100.0],["350 g - Gefüllte Aubergine , Mit Reis",50.0,1.0,5.7,2.0,"Beverages",100.0],["350G Sauce Bruschetta",71.0,1.6,6.6,3.1,"Carbs",100.0]]`);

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
