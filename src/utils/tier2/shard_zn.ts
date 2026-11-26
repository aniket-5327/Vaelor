import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Z Natural Foods - Whey Protein Isolate",391.3,78.3,4.3,6.5,"Protein",23.0],["ZNT Nutrition - Cluster Dextrin",400.0,0.0,100.0,0.0,"Fats & Nuts",50.0],["ZNT - Whey",390.0,74.3,7.7,6.7,"Protein",30.0],["Z Nutrition - ZProtein - Whey Protein (Brownie)",325.0,78.1,3.1,0.0,"Protein",32.0],["ZN-MG-B6",0.0,0.0,0.0,0.0,"Carbs",100.0],["Zü - Naranja",41.0,0.5,9.3,0.1,"Beverages",100.0]]`);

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
