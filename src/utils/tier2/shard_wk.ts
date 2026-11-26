import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["WK Dzik - Corn Cakes (Green Onion",379.0,8.9,81.0,1.8,"Vegetables",8.0],["WK Kellogg by Kids",363.2,8.5,68.0,2.8,"Beverages",30.0],["Wkgo",70.0,6.3,7.2,1.5,"Carbs",100.0],["WKS W.Heine GmbH - Rückenspeck",818.0,1.0,1.0,90.0,"Fats & Nuts",100.0]]`);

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
