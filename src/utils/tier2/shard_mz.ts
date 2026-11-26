import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["mzédita",100.0,8.0,4.0,12.0,"Carbs",100.0],["mézete - Humus with Zesty Zaatar",178.6,7.1,10.7,12.5,"Beverages",28.0],["mězete gourmet - Red Hot Chili HUMMUS Velvety Smooth",170.0,6.0,10.0,12.0,"Beverages",100.0],["Mézete - Hummus",200.0,6.0,10.0,16.0,"Carbs",100.0],["mēzete gourmet - Classic Tahini Sauce",150.0,4.0,6.0,15.0,"Dairy",100.0],["Mézete - Hummus With Crackers",250.0,8.0,26.0,14.0,"Snacks",81.0],["Mézes sütemény (puszedli)",357.0,6.0,80.0,1.5,"Carbs",100.0],["mzm - cream crackers",417.4,9.8,43.3,21.4,"Dairy",100.0],["Mzia - Semoule extra fine",369.0,12.8,73.4,1.9,"Carbs",100.0],["Mzia - Semoule fine",369.0,12.8,73.4,1.9,"Carbs",100.0],["Mzia - Semoule moyenne",369.0,12.9,73.4,1.9,"Carbs",100.0]]`);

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
