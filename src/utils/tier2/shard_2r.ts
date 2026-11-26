import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["2 @rexxggxcgc",472.0,5.1,73.0,17.0,"Carbs",100.0],["2% reduced fat milk",54.0,3.3,5.4,2.1,"Dairy",240.0],["2% Reduce Fat Milk",83.3,3.3,12.9,2.1,"Dairy",240.0],["2 ricottine",144.0,7.7,3.5,11.0,"Carbs",100.0],["2rodajas de salmón",216.0,18.7,0.0,15.7,"Carbs",100.0],["2 rodajas de salmon",216.0,18.7,0.0,15.7,"Protein",100.0],["2 rotis de porc filet",151.0,21.0,0.5,7.2,"Protein",100.0],["2 Rôtis de filet de porc",142.0,23.0,0.0,5.6,"Carbs",100.0],["2 Rinder Burger",247.0,12.3,23.1,11.3,"Fast Food / Rest.",100.0]]`);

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
