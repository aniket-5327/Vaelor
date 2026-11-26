import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Sjokonøtt",555.0,3.8,58.0,34.0,"Carbs",100.0],["Sjoko banan",388.0,3.9,71.0,10.0,"Carbs",100.0],["Sjorapport",99.0,23.0,0.0,0.8,"Carbs",100.0],["Sjörapport Cold-smoked salmon loin",211.0,23.0,0.0,13.0,"Protein",100.0],["SJÖRAPPORT",156.2,17.0,6.9,7.0,"Protein",100.0],["Sójový suk",218.0,6.0,20.5,8.5,"Carbs",50.0],["Sjöarps Rökeri - Varmrökt Limepepparlax",184.0,17.0,3.7,11.0,"Carbs",202.0]]`);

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
