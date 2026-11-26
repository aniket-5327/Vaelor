import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["3 pattes d'ours",331.0,5.8,39.0,17.0,"Carbs",100.0],["3 Pieces de Porc",128.0,21.0,0.5,4.6,"Carbs",100.0],["3 pâtés véganes",100.0,4.0,0.0,18.0,"Carbs",100.0],["3 Pavés aux cereales",305.0,9.8,52.0,5.5,"Carbs",100.0],["3 paupiettes de dinde",220.0,19.0,0.5,16.0,"Carbs",100.0],["3 pack gelato",186.0,4.1,25.0,7.8,"Carbs",100.0],["3 prochettes de porc (paprika)",100.0,18.1,1.8,2.4,"Carbs",100.0]]`);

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
