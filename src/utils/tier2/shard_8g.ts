import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["8 golden honey buns, golden honey",321.0,9.4,60.4,4.7,"Beverages",53.0],["8greens",15.0,0.0,0.0,0.0,"Carbs",100.0],["8 galettes chou-fleur, carotte, petit pois",131.0,3.6,13.0,6.7,"Carbs",100.0],["8 gauffrettes glacées",258.0,2.1,26.0,16.0,"Carbs",100.0],["8G Bioflan a La Rose Non Sucre",330.0,0.5,77.0,0.5,"Carbs",100.0]]`);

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
