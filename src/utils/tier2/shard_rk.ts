import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["R KITCHEN - GARLIC TUYO",411.8,23.5,1.2,34.1,"Carbs",85.0],["rök - Blueberry / Pomegranate Sparkling Water",0.0,0.0,0.0,0.0,"Beverages",473.0],["rök - Orange / Mango Sparkling Water",0.0,0.0,0.0,0.0,"Beverages",473.0],["rök - Peach / Pear Sparkling Water",0.0,0.0,0.0,0.0,"Beverages",473.0],["Räkor",67.0,15.7,0.1,0.4,"Carbs",100.0],["R&k Subs - Small tuna Sub R&k Subs",275.9,10.3,28.1,12.8,"Protein",203.0],["R&k Subs - Rusty beef & Cheese Pretzel bun",209.4,12.9,30.7,4.0,"Protein",224.5],["R-Kane - Z-Pro25 Vanilla",368.4,65.8,18.4,3.9,"Carbs",38.0],["Rökt Skinka - Jakobsdals",110.0,20.0,1.8,2.2,"Carbs",100.0]]`);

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
