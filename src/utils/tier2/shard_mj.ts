import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["mjölk choklad XL cookies",510.0,5.3,60.0,27.0,"Snacks",100.0],["Mjay's Specialty Baked Foods Inc. - Old World, Pocket Pita Breads",246.0,8.8,52.6,1.8,"Beverages",57.0],["Mjs Baked Goods - Strawberry Cheesecake Brownie",347.8,2.2,60.9,10.9,"Dairy",46.0,46.0],["MJ Tonic - Proteine de Riz brun fermenté",400.0,86.7,6.7,6.7,"Protein",100.0],["Möjo protein bombs Hazelnut",440.0,14.7,56.0,17.3,"Protein",15.0],["Mj's",95.0,0.0,23.7,0.0,"Carbs",100.0]]`);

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
