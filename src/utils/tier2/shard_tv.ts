import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Tvaroháček - Kakaovy",182.0,7.0,16.0,10.0,"Carbs",90.0],["Té verde matha",1.0,0.1,0.2,0.0,"Carbs",100.0],["TV FOOD - Cabbage And Chicken Dumplings",129.6,8.3,15.7,4.2,"Protein",108.0,18.0],["Tè Verde",0.0,0.0,0.0,0.0,"Carbs",100.0]]`);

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
