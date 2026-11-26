import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Xeque Mate",72.3,9.7,6.6,0.7,"Carbs",473.0],["Xeralba - Castañas",666.0,15.0,12.1,62.0,"Carbs",100.0],["Xenia - Feta",280.0,16.8,0.3,23.5,"Carbs",200.0],["Xetabel - Weichkäse aus Schafmilch",272.0,2.8,22.8,22.8,"Dairy",100.0],["Xetabel - Fromage à pâte molle de France affiné en saumure, gras, 100% _lait_ de brebis pasteurisé.",272.0,15.7,0.8,22.8,"Dairy",100.0]]`);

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
