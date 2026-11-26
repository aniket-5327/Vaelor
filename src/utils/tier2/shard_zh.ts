import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Zhers - Herb And Cheese Bagel",268.5,10.2,50.0,3.7,"Dairy",108.0],["Zhou - Plant complete",129.0,21.0,4.0,1.0,"Carbs",35.0],["Zhang - Fried Gluten Ball",440.0,30.0,12.0,30.0,"Carbs",50.0],["Zhenjiang Vinegar",26.7,2.7,6.7,0.0,"Carbs",100.0]]`);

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
