import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["99 Ranch - Dried Abalone Noodles",335.9,11.5,71.8,1.5,"Fast Food / Rest.",65.5],["99 Ranch - Supreme Soft Tofu",70.6,5.9,2.4,3.5,"Protein",85.0],["99 Ranch - Roasted Gluten",176.5,9.4,14.1,9.4,"Carbs",85.0],["99 Ranch Market - Shrimp Chips",500.0,0.0,64.3,28.6,"Protein",28.0],["99 Ranch Steamed Bread",280.0,8.0,57.0,2.5,"Beverages",100.0],["99 Ranch - Ground Pork 84% Lean 16% Fat",221.2,17.7,0.0,15.9,"Protein",113.0],["999, 999 Brand, Tung Chun Food - Shrimp Flavoured Slice",351.0,0.7,84.5,0.5,"Protein",100.0]]`);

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
