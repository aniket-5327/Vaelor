import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["D Dutchman - A2 Milk",64.0,3.2,4.8,3.2,"Dairy",250.0],["D Dutchman Dairy LTD - Old Fashioned Coffee Ripple Ice Cream",230.0,4.0,20.0,15.0,"Dairy",100.0],["DDB Tortillachips",534.0,9.6,45.8,33.6,"Snacks",100.0],["Ddi 1271855 Garfield Bubble Gum Tape Case Of",275.9,0.0,58.6,0.0,"Carbs",100.0],["DDH IPA",33.0,1.0,7.9,0.0,"Beverages",100.0]]`);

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
