import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["4 hauts de cuisse de poulet blanc",212.0,17.0,0.0,16.0,"Protein",100.0],["4 Hazelnut Praline Cookies",449.0,4.8,62.9,19.4,"Snacks",100.0],["4 huiles biomega 4",900.0,0.0,0.0,100.0,"Fats & Nuts",100.0],["4 Huiles",900.0,0.0,0.0,100.0,"Fats & Nuts",100.0],["4-hand Dan Outlaw Snax - Cosmic Grains Blue Corn Chips",500.0,0.0,57.1,28.6,"Snacks",28.0],["4 haut de cuisses de poulet",253.0,16.0,0.5,21.0,"Protein",100.0],["4 hauts de cuisse de pulet",253.0,16.0,0.5,21.0,"Protein",100.0],["4 hauts cuisse de poulet blanc",207.0,16.0,0.5,16.0,"Carbs",100.0],["4 hauts de cuisse de poulet",220.0,19.0,0.5,16.0,"Protein",100.0],["4 haches aux oignons et aux herbes",190.0,18.0,2.0,12.0,"Carbs",120.0],["4 Hachés Tendre et Moelleux",123.0,18.0,2.4,4.7,"Carbs",100.0],["4 hambugers",252.0,1.2,25.0,14.0,"Carbs",100.0]]`);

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
