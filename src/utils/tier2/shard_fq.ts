import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Fqc pa aile poulet +",0.0,0.0,0.0,0.0,"Carbs",100.0],["Fqc pa cuisse poulet +",0.0,0.0,0.0,0.0,"Carbs",100.0],["Fqc pa pilon poulet +",0.0,0.0,0.0,0.0,"Carbs",100.0],["Fqc pa filet de poulet +",0.0,0.0,0.0,0.0,"Carbs",100.0],["Fqc vache steak pele +",0.0,0.0,0.0,0.0,"Beverages",100.0],["Fqc chateaubriand vache +",0.0,0.0,0.0,0.0,"Beverages",100.0],["Fqc entrec/contref.vache+",0.0,0.0,0.0,0.0,"Carbs",100.0],["Fqc steak extra vache +",0.0,0.0,0.0,0.0,"Beverages",100.0],["Fqc vache filet mignon +",240.0,32.1,0.0,12.4,"Carbs",100.0]]`);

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
