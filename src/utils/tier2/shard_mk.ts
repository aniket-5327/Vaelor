import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["MK Seed Mix",474.0,27.0,0.8,35.0,"Fats & Nuts",100.0],["Mk - Ondulées crème sure et oignon",270.0,4.0,28.0,16.0,"Beverages",100.0],["Mäkitalon Farmi - Tupla Kana-Feta -salaatti",142.0,8.9,3.5,10.0,"Carbs",250.0],["Mk factory - Bagel's nature",298.0,10.0,46.0,6.8,"Carbs",100.0],["Mkandros - Schfaskäse Leicht",184.0,23.0,0.7,9.9,"Carbs",150.0]]`);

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
