import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["4-etage pierogis garnis",200.0,3.3,10.0,16.7,"Carbs",100.0],["4 Ever Fit - Egg White Protein",366.7,80.0,6.7,0.0,"Protein",30.0],["4EverFIT - Hydro Clear Peach Rings Whey Isolate Protein Powder",360.0,80.0,4.0,0.0,"Protein",25.0],["4EverFit - Isolated Plant Juice Protein",333.3,66.7,13.3,0.7,"Protein",15.0],["4EvweFit - Vegan Clear Isolated Plant Juice Protein - Blue Freeze",375.0,62.5,18.8,0.6,"Protein",16.0],["4Earth Farms - Baby Bok Choy",13.0,1.5,2.2,0.2,"Carbs",100.0],["4ever Fit - Egg White Protein - Chocolate Mousse",375.0,78.1,9.4,0.6,"Protein",32.0],["4 ESTACIONES",23.0,1.0,3.5,0.2,"Vegetables",100.0]]`);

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
