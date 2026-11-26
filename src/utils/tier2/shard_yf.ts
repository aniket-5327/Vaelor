import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["YF Farms - Petite Carrots",35.3,1.2,8.2,0.0,"Beverages",100.0],["Yfood",100.0,6.8,6.7,4.7,"Carbs",100.0],["Yfood - Perfect Pistacio",100.0,6.8,6.8,4.8,"Carbs",500.0],["Y Food Fresh Berry",499.2,34.0,35.0,23.0,"Fruits",500.0],["Yfood - This is Food Hazelnut",100.0,6.7,6.9,4.7,"Fats & Nuts",500.0],["Yfood - This is food vanille",100.0,6.8,6.8,4.7,"Carbs",125.0],["Y-Food - Trinkmahlzeit Classic Choco",100.0,6.0,7.3,4.8,"Carbs",500.0],["yfood Smooth Vanilla",100.0,6.7,7.7,4.4,"Carbs",100.0],["Yfood Saveur Chocolat",100.0,6.7,7.2,4.5,"Carbs",500.0],["Y Framboise",115.0,2.4,10.9,6.4,"Carbs",100.0]]`);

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
