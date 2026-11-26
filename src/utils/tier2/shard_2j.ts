import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["2 Jambonneux précuits Façon Winstub",179.0,26.1,1.0,7.4,"Carbs",100.0],["2 jarrets d'agneau braisés",190.0,18.0,0.0,12.0,"Carbs",100.0],["2 Jambonneaux précuits façon Winstub",179.0,26.1,1.0,7.4,"Carbs",100.0]]`);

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
