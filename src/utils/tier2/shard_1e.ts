import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["1 escalope de dinde extra find",105.0,24.0,0.0,1.0,"Carbs",100.0],["1er Prix - Emmental",369.0,27.0,0.5,29.0,"Carbs",100.0],["1 escalope extra fine",109.0,25.0,0.5,0.8,"Carbs",100.0],["1er petit pot artichaut",32.0,1.1,5.5,0.1,"Carbs",100.0],["1er Classic - Pomme Poire Sans sucres ajoutés*",63.0,2.0,13.0,0.5,"Beverages",100.0],["1ER PRIX - Riz au lait Sur lit de Caramel",135.0,2.3,26.0,2.4,"Carbs",200.0]]`);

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
