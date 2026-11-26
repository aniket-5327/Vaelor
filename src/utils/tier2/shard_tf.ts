import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Tfi Foods - Blue Cod Fillet",60.0,14.0,0.0,0.0,"Carbs",100.0],["Tè freddo gusto pesca",0.0,0.0,0.0,0.0,"Beverages",100.0],["tõffte Ruhrpott-Lutscher",382.0,0.1,95.6,0.1,"Carbs",100.0],["Tfm - Fresh market black garlic chicken",141.2,9.6,14.5,5.1,"Protein",510.0],["TFF Thin Cut Lamb Rolls",264.3,17.0,0.0,21.4,"Protein",112.0],["TFF Asian Food Inc - Premium Rainbow Combo Sushi",107.1,1.8,14.3,3.6,"Carbs",56.0]]`);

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
