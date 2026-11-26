import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["F-Bdy",22.0,2.0,2.0,2.0,"Carbs",100.0],["F-Bombs - Cookies & Cream Truffles, Cookies & Cream",428.6,3.6,48.2,25.0,"Dairy",28.0],["FBe cared one - Super water away",22.7,0.2,0.2,0.2,"Beverages",440.0],["FB Solution, Sans marque - Pain viennois",308.0,9.0,54.0,5.9,"Beverages",100.0],["FB Solution, Sans marque - Croissant MGM",434.0,8.2,45.0,24.0,"Snacks",55.0],["F Buchinger Et Cie - Mini saucisson sec Cacher",375.0,31.1,1.2,29.8,"Carbs",100.0],["Fbsa - Fromage d'abbaye - Abdijkaas",342.0,22.0,0.5,28.0,"Dairy",30.0]]`);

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
