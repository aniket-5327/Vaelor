import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["PMB-521",178.0,3.5,22.0,8.4,"Carbs",100.0],["P. Madeleine chocolat",459.0,6.4,46.0,27.0,"Snacks",100.0],["P.Moisson jambon blanc",140.0,21.0,1.0,3.0,"Carbs",100.0],["PM bio alpkäse Rigi",389.0,31.0,1.0,29.0,"Carbs",100.0],["Pm booster",0.0,0.0,0.0,0.0,"Carbs",100.0],["PM - Chateau De Bourgogne Cheese",400.0,6.7,3.3,40.0,"Dairy",30.0],["PMC Premier Marine Canada - Bass fillets",64.0,12.8,0.8,1.2,"Carbs",100.0]]`);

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
