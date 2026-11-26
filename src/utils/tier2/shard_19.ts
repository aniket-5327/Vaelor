import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["1906 - White Bread",275.0,7.5,50.0,2.5,"Beverages",100.0],["1990 Snacks - Savory Chicken Bone Broth",344.8,86.2,0.0,0.0,"Protein",11.6],["1905 Horseradish Sauce",400.0,0.0,20.0,40.0,"Carbs",100.0],["1949 Nut Co - Sea Salt & Pepper Peanuts",571.4,25.0,17.9,50.0,"Fats & Nuts",28.0],["190G SCE Pesto alla genovese",492.0,4.7,11.0,47.0,"Carbs",100.0],["1926",161.0,18.1,0.9,9.5,"Carbs",100.0],["1919 L'original",400.0,26.4,3.2,31.4,"Carbs",100.0]]`);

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
