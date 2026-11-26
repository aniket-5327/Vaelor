import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Dziuk’s Meat Market - Spicy Strip Beef Jerky",418.0,34.0,11.3,26.2,"Protein",256.0],["Dzik cherry zero cukru",3.0,0.5,0.5,0.5,"Beverages",500.0],["Dzik - Creamy Coconut",392.0,41.0,26.0,14.0,"Dairy",73.0],["Dziki Bill - Ninja",73.1,1.2,16.4,0.3,"Carbs",5.0],["Dziovinta duonelė/Dried bread scones",454.0,10.0,66.1,15.2,"Carbs",100.0]]`);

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
