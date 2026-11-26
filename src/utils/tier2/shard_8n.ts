import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["8 No Prawn Tempura",298.0,6.5,27.3,17.2,"Carbs",100.0],["8 new england hot dog rolls",282.0,7.7,51.3,2.6,"Beverages",39.0],["8 nems de crevettes",219.0,8.6,38.0,3.5,"Protein",100.0],["8 Nems Poulet",219.0,3.2,24.0,11.0,"Protein",100.0],["8 nems aux légumes",196.0,3.4,26.0,9.9,"Vegetables",100.0],["8 nems au poulet",203.0,7.6,23.0,8.6,"Protein",100.0],["8 Nems de poulet",203.0,6.8,21.0,9.8,"Protein",100.0],["8 nems porc",258.0,4.6,22.0,17.0,"Protein",100.0]]`);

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
