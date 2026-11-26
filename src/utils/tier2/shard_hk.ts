import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Hkbujvj",355.0,51.0,8.0,32.0,"Carbs",100.0],["HK Anderson - Peanut Butter Filled Pretzel Nuggets",466.7,16.7,56.7,20.0,"Dairy",30.0],["HKL A - Hähnchenbrustfilet",103.0,22.0,0.0,1.7,"Carbs",100.0],["HK - Viljaporsaan Marinoitu Fileepihvi",126.0,16.0,4.2,5.2,"Carbs",100.0],["Hk - Gris inrefile",113.0,17.0,2.4,4.2,"Carbs",100.0],["HK - Vilja porsaan Ulkofilee",140.0,22.0,0.0,5.8,"Carbs",100.0]]`);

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
