import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["R2-délix - Réglisse à la fraise",375.0,2.5,85.0,2.5,"Carbs",40.0],["R2 Delix - Raspberry Cables",375.0,2.5,85.0,2.5,"Fruits",40.0],["R2 Delix - Classix Mixmix Candy",325.0,2.5,77.5,0.5,"Snacks",40.0],["R2 Delix - Sour Spatial Mix",350.0,5.0,80.0,0.0,"Carbs",40.0,4.4],["R2 Delix - Sour Spatial Miximix",350.0,5.0,80.0,0.0,"Snacks",40.0]]`);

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
