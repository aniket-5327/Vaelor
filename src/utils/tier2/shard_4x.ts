import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["4x cheese buldak ramen",406.9,11.0,60.7,13.1,"Dairy",145.0],["4x millefeuilles",329.0,3.1,39.0,18.0,"Snacks",100.0],["4X125G Yaourt Nature",48.0,4.0,4.9,1.5,"Dairy",100.0]]`);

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
