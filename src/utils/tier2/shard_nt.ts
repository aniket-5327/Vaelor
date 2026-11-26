import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["NüTRL",28.2,0.0,0.3,0.0,"Carbs",100.0],["Nütrl lime",28.2,0.0,0.3,0.0,"Carbs",100.0],["Nütrl canneberge",28.2,0.0,0.0,0.0,"Carbs",100.0],["Nütrinugget - Xocetella",500.0,18.8,31.2,37.5,"Snacks",32.0],["Nútrait - Protein Granola",266.8,0.0,37.8,12.2,"Protein",65.0],["Nútrait - Nutrail Protein Granola Chocolate",369.2,23.1,52.3,6.9,"Protein",65.0],["Nötlandet - Naturella Hasselnötter",628.0,14.9,16.7,60.8,"Carbs",100.0],["Nötlandet - Naturella Mandlar",613.0,25.4,5.0,53.4,"Carbs",100.0],["Nötkött Entrecote",142.0,21.7,0.0,6.1,"Carbs",100.0],["Nöt & Fläsk - Nöt Och Fläsk Blandfärs",260.0,18.0,0.0,20.0,"Carbs",100.0],["Nöt o fläsk - Blandfärs",250.0,17.5,0.0,19.5,"Carbs",100.0]]`);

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
