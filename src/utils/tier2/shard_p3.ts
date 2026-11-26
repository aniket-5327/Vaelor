import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["P3 - Turkey Colby Jack Almonds",280.7,11.0,4.0,12.0,"Fats & Nuts",56.0],["P3 - Portable Protein Pack Ham Colby Jack Cashews",145.5,19.6,7.1,19.6,"Protein",56.0],["P3 - Turkey Ham Cheddar",227.3,18.5,3.1,15.4,"Carbs",65.0],["P33 - Breaded Shrimp",44.0,0.8,10.4,0.0,"Protein",125.0],["P3 - Chicken cashews monterey jack",180.0,12.0,5.0,12.0,"Protein",100.0]]`);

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
