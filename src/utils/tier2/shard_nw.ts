import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Nwpc, Ronzoni, Ronzoni Healthy Harvest - Whole Grain Penne Rigate",321.4,12.5,71.4,2.7,"Beverages",56.0],["NW Farms - Northwest Farms Chicken Boneless Skinless Thighs",133.9,17.9,0.0,7.1,"Protein",112.0],["Nüwa - Barras Nüwa con quínoa, pistache, chía y arándano",333.3,10.0,50.0,13.3,"Snacks",30.0],["Nüwa - Barras Nüwa con almendra, cacao, arándano y menta",460.0,17.0,19.0,35.0,"Carbs",100.0],["Nüwa - Barras Nüwa con coco almendra nuez y semilla de girasol",480.0,16.0,16.0,39.0,"Carbs",100.0],["Nwma - Krithino pakaimadi",373.0,10.6,62.4,6.1,"Carbs",25.0]]`);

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
