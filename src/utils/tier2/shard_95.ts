import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["95 nutrition - Careless buffalo wing meatball",116.2,10.8,5.4,4.3,"Fats & Nuts",277.0],["95 Nutrition - PB power bites",215.5,15.5,19.0,8.6,"Fats & Nuts",58.5],["95 Nutrition - Street Brawler Taco",371.0,30.0,29.0,14.0,"Fast Food / Rest.",311.0],["95 nutrition - The walking taco",114.8,10.8,9.8,4.0,"Fast Food / Rest.",297.0],["95 nutrition - Mex taquito",82.1,8.4,6.7,2.2,"Fats & Nuts",358.0],["95 nutrition - Bandits burrito bowl",395.0,38.0,33.0,12.0,"Fast Food / Rest.",1.0],["95 Nutrition - Sticky Asian Meatballs",99.3,8.3,11.3,2.3,"Fats & Nuts",300.0],["95 nutrition - Chorizo breakfast wrap",109.7,8.0,6.3,5.7,"Fats & Nuts",175.0],["95 nutrition - BIG MAC BOWL",61.1,6.0,3.8,2.6,"Fats & Nuts",453.0],["95 petites joies",450.0,5.0,70.0,17.5,"Carbs",100.0],["95023 pate de campagne",331.0,0.0,2.0,30.0,"Carbs",100.0]]`);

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
