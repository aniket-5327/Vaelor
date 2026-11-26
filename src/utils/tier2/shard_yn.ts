import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Ynjn",40.0,0.8,9.2,0.2,"Carbs",100.0],["Ynsadiet - Barrita proteica",448.6,20.9,42.9,20.0,"Carbs",35.0],["Ynsadiet - Triptofano",9.0,10.0,0.0,0.0,"Carbs",100.0],["Y - Nouilles",452.0,8.7,56.7,21.1,"Carbs",100.0]]`);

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
