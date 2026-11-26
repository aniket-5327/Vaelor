import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["A2 Milk Company - Milk",64.0,3.2,4.8,3.2,"Dairy",250.0],["A2 - Half And Half Cream",133.3,3.3,6.7,10.0,"Dairy",15.0],["A2 Organic Yogurt",86.7,4.0,8.0,4.0,"Dairy",100.0],["A2 Whole Milk",66.7,3.3,5.4,3.8,"Dairy",240.0],["a2 - 2% Reduced Fat Milk",50.0,3.3,5.0,2.1,"Dairy",240.0],["a2 - Half and Half",133.3,3.3,3.3,10.0,"Carbs",100.0],["A2 Grassfed Milk 2% - 2% Grassfed Milk",50.0,3.3,5.0,2.1,"Dairy",240.0]]`);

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
