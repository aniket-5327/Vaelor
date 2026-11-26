import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["züger frischkäse - Bura",707.0,0.7,0.5,78.0,"Dairy",100.0],["Züger - Mozzarella herzen",246.0,18.9,1.0,18.5,"Carbs",115.0],["Züger - Heimlich mozzarella",246.0,19.0,1.0,19.0,"Carbs",100.0],["Züger - Mozzarella sans lactose",251.0,19.0,1.0,19.0,"Dairy",100.0],["Züger - Mozza Vella",215.0,8.5,5.3,17.0,"Carbs",125.0]]`);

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
