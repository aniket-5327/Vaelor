import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["גבינת סקי 5 אחוז",120.0,9.9,4.9,6.3,"Carbs",100.0],["מחלבות גד - גבינה צפתית 5%",117.0,12.0,6.0,5.0,"Carbs",100.0],["Νουνου στραγγιστο 5%",198.0,19.0,8.2,10.0,"Carbs",200.0],["Родна стряха - Ябълков оцет 5%",22.6,0.0,0.6,0.1,"Carbs",100.0],["Вкусвилл - Творог 5%",121.0,16.0,3.0,5.0,"Carbs",200.0]]`);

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
