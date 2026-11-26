import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["EWL Naturprodukte - Guarkernmehl",191.0,4.0,1.0,0.5,"Carbs",100.0],["EWL - INULIN Natürliche Ballaststoffe",10.0,0.0,5.0,0.0,"Carbs",100.0],["Ewald Lietke - Königsberger Marzipan",496.0,9.2,49.6,26.4,"Snacks",100.0],["EWS - Eternal Protein",362.2,68.9,13.3,2.2,"Protein",45.0],["EWS - Vanilla Eternal Protein",362.2,68.9,13.3,2.2,"Protein",45.0],["EWD - Chocolate Protein",362.2,68.9,13.3,2.2,"Protein",45.0],["Ewen - Couscous",353.0,12.0,69.0,1.8,"Carbs",100.0],["E.Wedel - Plusieurs Mlecsko",454.0,3.4,57.0,23.0,"Carbs",100.0]]`);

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
