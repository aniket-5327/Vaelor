import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["QWLY - Dumplings Pork & Bokchoi",200.0,10.0,29.0,5.0,"Protein",100.0],["Qwench Chocolate Whey Protein Powder",379.3,75.9,10.3,5.2,"Protein",29.0],["Q-whey",364.0,83.0,3.7,1.4,"Protein",100.0],["Qwetch - Solid drinks fraise framboise",1.0,0.0,0.5,0.0,"Beverages",500.0]]`);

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
