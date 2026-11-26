import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Vyne botanicals",0.0,0.0,0.0,0.0,"Carbs",100.0],["Vyne Botanicals - eau aux agrumes",0.0,0.0,0.0,0.0,"Carbs",100.0],["Vyrobeno - Feta",276.0,17.0,0.7,23.0,"Carbs",100.0],["Vyasa - Kitchari Rice And Lentil Mix",249.0,15.0,45.5,1.8,"Carbs",200.0],["Vybes - Peach Ginger",9.9,0.3,2.3,0.0,"Carbs",354.9],["Vybes mind + body function 15 mg hemp cbd",6.0,0.0,4.8,0.0,"Carbs",100.0]]`);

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
