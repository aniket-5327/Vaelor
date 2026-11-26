import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["5 oreillettes",546.0,5.0,51.0,35.0,"Carbs",100.0],["5 Oceans - Morceaux De Thon,",99.0,23.0,0.5,0.8,"Carbs",100.0],["5 Océans - Thon entier au naturel",99.0,23.0,0.5,0.8,"Protein",100.0],["5 Oceans - Thon dans l'Eau (en Conserve)",99.0,23.0,0.5,0.8,"Carbs",100.0],["5 océans",99.0,23.0,0.5,0.8,"Carbs",100.0]]`);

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
