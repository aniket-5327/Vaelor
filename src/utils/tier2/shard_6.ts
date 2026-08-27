import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["コストコ - 6種の具材のポテトサラダ",153.0,4.1,12.7,9.7,"Carbs",100.0],["Зелёная Точка - Суши Лосось 6 Шт",182.0,9.3,24.9,5.0,"Carbs",160.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
