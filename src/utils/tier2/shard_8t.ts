import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["8th Continent - Original Soy Beverage",34.0,3.4,3.0,1.1,"Beverages",8.0],["8 tortilla wraps",263.0,7.3,52.4,1.7,"Carbs",100.0],["8 TRS JAMBON SEC",159.0,26.0,0.5,2.2,"Carbs",100.0],["8 tripoux d Auvergne",78.0,13.0,0.7,2.8,"Carbs",100.0]]`);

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
