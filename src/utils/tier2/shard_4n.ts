import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["4 no duck rolls",195.0,2.7,25.6,8.3,"Carbs",100.0],["4 no pork belly bao buns",201.0,5.1,27.5,7.2,"Protein",100.0],["4 No Steak Pies",223.0,7.7,25.5,9.6,"Beverages",100.0],["4 Nems",136.0,7.3,19.2,2.9,"Carbs",100.0],["4 nems poulet avec sauce",203.0,6.8,21.0,9.8,"Protein",100.0],["4NY Sfoglini Pasta - Trumpets",350.9,12.3,73.7,0.9,"Beverages",100.0],["4 nems poulet",161.0,5.7,21.0,5.7,"Protein",20.0],["4 nems poulet 75g",198.0,5.7,21.0,9.7,"Protein",100.0]]`);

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
