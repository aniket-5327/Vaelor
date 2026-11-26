import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["60 whole wheat large tortillas",300.0,8.3,50.0,7.5,"Carbs",100.0],["60% dark chocolate almond butter cups",571.4,10.7,39.3,42.9,"Dairy",100.0],["60% whole wheat dinner rolls",289.5,10.5,50.0,3.9,"Carbs",100.0],["60/40 Baker’s Blend",366.7,13.3,70.0,3.3,"Carbs",100.0]]`);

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
