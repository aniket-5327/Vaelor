import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["U - 8 petits pavés",238.0,7.9,49.2,0.7,"Carbs",100.0],["U - 8 andouillettes aux herbes",222.0,19.0,0.3,18.0,"Carbs",100.0],["U - 8 Gaufres Pâtissières au Sucre",452.0,7.6,50.0,24.0,"Snacks",3.0]]`);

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
