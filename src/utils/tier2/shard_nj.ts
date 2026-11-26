import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Njaim - Pickled Turnips",30.0,1.0,5.9,0.0,"Carbs",100.0],["Njaim - Traditional Hummus",166.7,6.7,16.7,10.0,"Carbs",30.0],["Njaim - Meat Pie Squares",320.0,12.0,30.0,16.0,"Carbs",50.0],["Njalgies - Blodpalt",188.0,10.3,27.5,3.5,"Carbs",100.0]]`);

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
