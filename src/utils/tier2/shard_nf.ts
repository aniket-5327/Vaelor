import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["NFJ Beetroot Drink",51.0,0.1,12.5,0.5,"Beverages",100.0],["N Food - Panino Zero - cacao low carb",298.0,25.0,8.0,14.0,"Carbs",100.0],["NFS - Nutriwhey Natural Whey Protein Powder Cafe Cream",400.0,71.4,17.1,6.0,"Protein",35.0]]`);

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
