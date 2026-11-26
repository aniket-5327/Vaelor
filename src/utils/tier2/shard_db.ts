import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["D - Brown Rice Cakes",400.0,6.7,80.0,3.3,"Carbs",2.0],["D - BBQ Peanuts",600.0,22.2,28.9,44.4,"Beverages",45.0],["D - Boisson aux amandes enrichie",30.0,0.0,5.0,1.0,"Dairy",100.0],["D - BBQ Potato Chips",520.0,6.0,54.0,32.0,"Beverages",50.0],["D - Butter Flavour Popcorn",520.0,10.0,54.0,30.0,"Dairy",50.0],["DBL Values - Chocolate milk",57.1,3.4,10.1,0.0,"Dairy",236.6],["Döberitzer Heide-Galloways - Bio-Rinderleberwurst",139.0,12.0,6.1,7.4,"Carbs",100.0]]`);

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
