import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["E3 Energy Cubes Peanut Butter Chocolate Protein Bar",439.4,16.0,26.0,16.0,"Protein",100.0],["E3 Energy Cubes - Lemon Blueberry Protein Bar",409.1,21.2,42.4,21.2,"Protein",66.0],["E3 Energy Cubes - Pb & Jam Strawberry Energy Cubes, Pb & Jam Strawberry",270.0,15.0,27.0,13.0,"Fruits",100.0]]`);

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
