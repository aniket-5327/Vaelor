import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["7th Avenue Pizza - Five Cheese Pizza",250.0,13.2,22.4,11.8,"Dairy",152.0],["7 Étapes",460.0,4.0,54.0,28.0,"Carbs",100.0],["7th Heaven - Caramel sea salt oat milk chocolate",545.5,3.0,60.6,30.3,"Dairy",33.0],["7th Heaven - Oat Milk Peanut Butter Cup",571.4,9.5,42.9,38.1,"Dairy",21.0,21.0],["7th Heaven - Oat Milk Peanut Butter Cups",571.4,9.5,42.9,38.1,"Dairy",21.0]]`);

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
