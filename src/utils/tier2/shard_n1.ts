import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["N*1 barbecue sauce",20.0,0.0,4.6,0.0,"Carbs",100.0],["N°15",130.0,1.0,37.0,0.0,"Carbs",100.0],["N1 - Poulet Brust",111.0,23.0,0.8,2.1,"Carbs",100.0],["N1 - Chicken",111.0,23.0,0.8,2.1,"Protein",100.0],["N1 - Chicken Diced (raw)",111.0,23.0,0.8,2.1,"Protein",100.0],["N1 - Chicken Breast",102.0,24.0,0.0,0.7,"Protein",100.0]]`);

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
