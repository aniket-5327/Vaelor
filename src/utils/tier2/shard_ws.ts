import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["WSL Corp - Premium Baking Potatoes",74.3,2.0,17.6,0.0,"Vegetables",148.0],["WSNF - Fire Roasted Salsa",29.4,1.2,5.9,0.0,"Carbs",85.0],["Wsq",387.0,0.0,97.0,0.0,"Carbs",100.0],["Wästgöta Kloster - Munkens Svarta",384.0,25.0,0.0,31.0,"Carbs",100.0],["Wästgöta Kloster - Munken Svarta",384.0,25.0,0.0,31.0,"Carbs",100.0],["Wästgöta Kloster - Munkens Svarta Ost 10%",224.0,33.0,0.0,10.0,"Carbs",100.0],["Wästgöta Kloster - Munkens Svarta 10%",224.0,33.0,0.0,10.0,"Carbs",100.0],["Wästgöta Kloster - Svarta 10% ost",224.0,33.0,0.0,10.0,"Carbs",100.0],["Wüstel meranese",226.0,13.0,0.9,19.3,"Carbs",100.0]]`);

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
