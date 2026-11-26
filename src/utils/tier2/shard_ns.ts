import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Nōshu - Dark Chocolate Cherry and Coconut",416.7,3.3,13.1,30.7,"Snacks",42.0],["N’sane Asylum - Extreme Pre Workout",37.3,0.0,0.0,0.0,"Carbs",13.4],["Néssi - Long Fusilli",357.1,12.5,76.8,0.0,"Carbs",56.0],["Nü Sauce - Sirracha Maple",33.3,0.0,6.7,0.0,"Carbs",15.0],["NÜSAUSE - Honey Mustard",33.3,0.0,6.7,0.0,"Carbs",15.0],["Nüssslit Salat Salade de rampon",21.6,2.0,2.9,0.4,"Vegetables",100.0],["Nässjö Chark - Grillkorv",215.0,11.0,7.2,15.0,"Carbs",100.0]]`);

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
