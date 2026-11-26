import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["2 new york deli inspired beef steak burgers",319.0,27.6,2.9,21.3,"Protein",100.0],["2 no salmon fillets",216.0,12.0,15.6,11.4,"Protein",100.0],["2 NO SALMON EN CROUTE",311.0,6.7,27.2,18.8,"Protein",100.0]]`);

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
