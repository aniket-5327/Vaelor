import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["41% Milk Chocolate - Brown Butter & Toasted Hazelnuts",558.1,7.0,51.2,37.2,"Dairy",100.0],["41% milk Honey sponge toffee & bee pollen",511.1,6.7,60.0,31.1,"Dairy",100.0],["411",46.0,0.0,11.3,0.0,"Carbs",100.0],["411 Flavoured Soft Drink Peach & Pineapple",49.7,0.0,11.8,0.0,"Beverages",100.0]]`);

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
