import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["4life - PRO-TF Chocolate",411.8,58.8,29.4,5.9,"Protein",17.0],["4life - Quinoa vermelha",377.8,16.0,71.1,8.2,"Carbs",45.0],["4 LEAF - Peanut Butter Crunchy",640.0,25.0,21.9,50.0,"Dairy",100.0],["4life Research - Whey Pro TF",382.4,58.8,27.1,4.1,"Protein",17.0],["4 langues fourrées",442.0,4.6,58.0,21.0,"Carbs",100.0]]`);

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
