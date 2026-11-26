import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["72% COCOA dark Chocolate",552.6,7.9,42.1,42.1,"Snacks",100.0],["72% cacao chocolat noir",552.6,7.9,42.1,42.1,"Snacks",100.0],["72% chocolat chia noir",210.0,3.0,16.0,16.0,"Carbs",100.0],["7222 Schiers-Lunden, Metzgerei Mark - Rohschinken am Stück",229.0,34.0,0.3,11.5,"Carbs",100.0],["72% noir",609.0,6.3,33.0,48.0,"Snacks",100.0],["72 macarons - Macarons",416.0,9.8,52.0,18.0,"Snacks",100.0]]`);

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
