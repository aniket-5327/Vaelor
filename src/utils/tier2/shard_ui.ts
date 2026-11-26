import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Uildriks - Rookspek blok",270.0,13.0,1.0,24.0,"Carbs",35.0],["Ui je suis un baka",403.0,0.5,84.0,6.2,"Carbs",100.0],["U - Infusion Verveine et Menthe",4.0,0.0,0.0,0.0,"Beverages",100.0],["U - Infusion saveur fruits rouges",4.0,0.0,0.0,0.0,"Beverages",100.0],["U - Infusion saveur poire vanille",4.0,0.0,0.0,0.0,"Beverages",100.0],["U - Infusion tilleul miel",4.0,0.0,0.0,0.0,"Beverages",100.0],["U - Infusion au thym",0.0,0.0,0.0,0.0,"Beverages",100.0],["U - Infusion hibiscus framboise",19.0,0.5,4.7,0.5,"Carbs",100.0],["U - Infusion de thé blanc du hunan et d'hibiscus",14.0,0.5,3.4,0.5,"Beverages",100.0],["U - Infusion de thé noir du Kerala à l'arôme naturel de grenade",14.0,0.5,3.4,0.5,"Beverages",100.0],["U - Infusion camomille",1.0,0.1,0.2,0.0,"Beverages",100.0]]`);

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
