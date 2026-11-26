import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["J. L. Kraft - Tex Mex",300.0,23.3,0.0,26.7,"Carbs",30.0],["J. L. Kraft - Pure J. L Kraft Fig Balsamic Dressing And Marinade",433.3,0.7,16.7,40.0,"Vegetables",30.0],["Jlm - Fried Peas - Salted",120.0,5.0,0.0,3.0,"Carbs",100.0],["JL.Malaurie - Le Chevalier Gigandet 2010",71.0,0.6,15.6,0.4,"Beverages",100.0],["Jl gusto dell italia - Tiramisu",278.0,4.0,35.0,12.0,"Snacks",100.0]]`);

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
