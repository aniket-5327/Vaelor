import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["P'nuttles - Pnuttles butter toffee coconut peanuts",466.7,13.3,56.7,23.3,"Dairy",30.0],["P.NUTTLES - BUTTER TOFFEE PEANUTS",466.7,13.3,56.7,23.3,"Dairy",100.0],["Pändy sour creme & onion Lentil rings",454.0,13.0,60.0,17.0,"Snacks",100.0],["Pânco - Biscoito wind",135.0,3.6,20.0,4.5,"Carbs",30.0]]`);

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
