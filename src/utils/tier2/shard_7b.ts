import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["7 Brew - Fruit Rollup Energy",266.7,0.0,66.7,0.0,"Fruits",30.0],["7 Brew - Brunette Brownie",70.8,2.5,11.1,2.2,"Carbs",325.0],["7 Brew - Banana Bread",64.6,2.2,10.2,2.2,"Fruits",325.0],["7 brochettes de porc",220.0,16.0,0.7,17.0,"Protein",100.0],["7 brochettes de bœuf",210.0,16.0,0.5,16.0,"Protein",100.0],["7 brochettes de boeuf",210.0,16.0,0.0,16.0,"Carbs",100.0],["7 brochettes de porc extra tendre",129.0,17.0,0.0,6.8,"Protein",100.0]]`);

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
