import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["GV Chocolate chip cookies - Cookies",110.0,1.0,15.0,6.0,"Snacks",24.0],["GV - Fudge Creme cookies",461.5,3.8,69.2,19.2,"Snacks",26.0],["gv buttermilk pancake and waffle mix",338.6,6.8,72.6,1.3,"Dairy",100.0],["GV whole grain spaghetti",352.9,12.9,75.3,2.4,"Carbs",100.0]]`);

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
