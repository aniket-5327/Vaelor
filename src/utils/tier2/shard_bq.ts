import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Bqr",230.0,2.0,34.0,10.0,"Carbs",100.0],["BÉQUET CARAMEL - CARAMEL CUPS",500.0,4.8,59.5,31.0,"Carbs",42.0],["Béquet - Caramel Celtic Sea Salt",500.0,0.0,70.6,23.5,"Carbs",100.0],["Bqt 125G Roquette,",13.0,1.0,1.8,1.7,"Beverages",100.0]]`);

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
