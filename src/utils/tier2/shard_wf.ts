import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["WF Pizza Gluten Free / Sans Gluten - Margherita, Cauliflower Crust, GF",206.1,6.7,32.1,5.5,"Fast Food / Rest.",100.0],["WF - Hot Honey Pretzel Bites",337.5,8.8,28.8,21.2,"Carbs",80.0],["WF • 🇨🇦Save-On-Foods - Peaches & Cream Corn",70.0,3.0,18.0,0.5,"Dairy",85.0],["Wfarm - chocolate chip cookies",440.9,4.4,61.7,19.8,"Snacks",45.4],["W. F. Chinns - Sweet Chilli Sausages",166.0,17.1,9.4,6.7,"Snacks",125.0]]`);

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
