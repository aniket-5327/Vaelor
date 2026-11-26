import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["70% cocoa dark chocolate thins mint",475.0,7.5,65.0,22.5,"Snacks",100.0],["70% whole wheat Kaiser rolls 6item",45.0,2.0,8.5,0.5,"Carbs",100.0],["70% cacao éclats de caramel",525.0,7.4,43.0,34.0,"Carbs",100.0],["70% dark chocolate infused with sriracha hot sauce and himalayan pink salt, hot salted sriracha chocolate",532.0,7.1,35.7,39.3,"Snacks",28.0],["70% organic cacao",220.0,5.0,27.0,15.0,"Carbs",100.0],["70%Cacao feve tonka du Brésil",570.0,9.2,36.0,41.0,"Snacks",100.0],["700g - Carré de porc farci",235.0,15.0,4.6,17.0,"Protein",100.0]]`);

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
