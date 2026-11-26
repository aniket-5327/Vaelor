import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Jroger - Kroger Hickory Smoked Ham",166.7,17.9,4.8,8.3,"Carbs",84.0],["Jérémy artisanal de porc",233.3,46.7,0.0,3.3,"Carbs",100.0],["JRs - Yell-O Mustard",200.0,4.0,40.0,2.0,"Carbs",5.0],["JRE Franchising- Inc. - Watermelon",38.0,0.6,8.6,0.0,"Beverages",226.0],["JR's Bar-B-Q Sauce Original",80.0,0.0,20.0,0.0,"Carbs",100.0],["JR’s ground Beef",258.9,17.9,0.0,20.5,"Protein",112.0]]`);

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
