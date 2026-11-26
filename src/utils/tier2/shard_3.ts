import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Самокат - Пирожное Картошка 3шт",310.0,6.5,35.0,16.0,"Carbs",150.0],["万代 - 3種のチーズ入りクリーミーコロッケ",256.0,3.7,20.3,17.4,"Carbs",100.0],["イオンフードスタイル - 3種醤油使用！サクっもやわらかいイカ唐揚げ",297.0,13.5,16.3,19.6,"Carbs",100.0]]`);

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
