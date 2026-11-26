import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["34 degree crisps - Sesame crisp",400.0,15.0,75.0,7.5,"Carbs",20.0],["34° Crisps - Caramelized Onion Cheese Crisps",464.3,15.1,31.3,18.6,"Dairy",28.0],["34° Crisps - Rosemary & Garlic Cheese Crisps",464.3,17.9,58.2,17.9,"Dairy",28.0],["34° - CRISPS",466.7,13.3,73.3,10.0,"Carbs",100.0],["34° CRISPS - ORIGINAL CRISPS",400.0,13.3,80.0,0.0,"Snacks",15.0],["34 Degrees - Crispbread whl grain",333.3,13.3,66.7,0.0,"Beverages",15.0],["3 / 4 Ananas En Morceaux Martin S *",61.0,0.5,15.6,0.1,"Beverages",100.0]]`);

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
