import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["IWON Organics - Maple Protein Granola Clusters",400.0,20.0,53.3,11.7,"Protein",100.0],["IWON Organics - Vanilla Blueberry Granola Clusters",400.0,20.0,53.3,11.7,"Beverages",100.0],["iwon organics - PROTEIN crisps SOUR CREAM & ONION",460.0,18.0,50.0,22.0,"Protein",50.0],["Iwon organics - Protein stix",476.2,16.7,52.4,21.4,"Protein",42.0],["iwon organics protein puffs",464.3,14.3,50.0,21.4,"Protein",28.0]]`);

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
