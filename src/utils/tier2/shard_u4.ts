import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["U - 4 cuisses de poulet blanc",198.0,18.0,0.0,14.0,"Protein",100.0],["U - 4 pilons de poulet blanc",134.0,18.0,0.0,6.9,"Protein",100.0],["U - 4 cuisses de poulet jaune",198.0,18.0,0.0,14.0,"Protein",100.0],["U - 4 pilons de poulet jaune",134.1,18.0,0.0,6.9,"Protein",100.0],["U - 4 haut de cuisse de poulet blanc",212.0,17.0,0.0,16.0,"Protein",100.0],["U - 4 yaourts à boire fraise",82.2,3.5,13.0,1.8,"Dairy",100.0],["U - 4 yaourts à boire, 2 pêche 2 framboises",82.2,3.5,13.0,1.8,"Dairy",100.0],["U - 48 Feuilletés",288.0,6.1,30.6,15.4,"Carbs",100.0]]`);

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
