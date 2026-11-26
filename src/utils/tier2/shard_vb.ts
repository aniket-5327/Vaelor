import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["VBites - Falafel",243.0,13.1,26.6,9.0,"Carbs",100.0],["Vb filet américain 70%",178.0,15.0,2.3,12.0,"Carbs",100.0],["VB - Whey VB 104",391.0,89.1,0.0,3.5,"Protein",100.0],["Výběrová šunka",136.0,19.0,2.6,5.4,"Carbs",100.0],["V Burger",203.0,16.0,8.2,11.0,"Fast Food / Rest.",100.0]]`);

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
