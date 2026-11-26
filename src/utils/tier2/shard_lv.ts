import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Lève-au-four pizza peoperoni",214.3,9.9,30.8,6.0,"Fast Food / Rest.",100.0],["Lèvres Chaudes",333.3,0.0,84.6,0.0,"Carbs",100.0],["LVM Superfoods - Mixed Berries",46.7,0.8,8.5,0.7,"Carbs",150.0],["Lívio - Canja com peito de frango",68.0,4.8,9.0,1.4,"Carbs",350.0],["Lá villa - Delicias románticas",416.0,2.7,79.0,10.0,"Carbs",100.0],["LVQR Tranchetes 8T",196.0,13.5,5.0,13.5,"Dairy",100.0]]`);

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
