import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["15 petites galettes",505.0,6.4,64.0,25.0,"Carbs",100.0],["15 crousti panés",177.0,12.0,13.6,7.9,"Carbs",100.0],["15 mini viennoiserie",401.0,6.5,41.0,23.0,"Carbs",100.0],["15 mini viennoiseries",303.0,0.7,35.0,15.0,"Carbs",100.0],["1.5% milkfat lowfat yogurt pouches",90.0,5.0,15.0,1.5,"Dairy",100.0],["1546 - Saucisson sec cheddar vieilli et bacon",400.0,30.0,3.3,30.0,"Carbs",30.0],["1546 - Saucisson",300.0,43.3,3.3,11.7,"Carbs",30.0],["15 p'tits sablés à la vanille de Madagascar",535.7,7.1,60.7,28.6,"Carbs",100.0],["15 Grain Mixed Powder with Yam",375.0,0.0,80.0,3.0,"Carbs",100.0],["Простоквашино - Сметана 15%",160.0,2.0,3.6,15.0,"Carbs",20.0],["15 cereales y semillas",295.0,10.5,45.8,6.6,"Carbs",100.0],["15 maxi barres guimauve assorties",413.0,4.5,67.7,14.4,"Carbs",100.0],["ΓΑΛΠΟ - Φρέσκο γάλα 1,5%",46.0,3.5,4.8,1.5,"Carbs",100.0],["15 free range eggs",131.0,13.0,0.5,9.0,"Protein",100.0],["150 g e",166.0,3.5,3.7,15.0,"Beverages",100.0],["1,5KG Fraise Ptit Friquet",343.0,2.7,83.0,0.5,"Carbs",100.0],["1,5KG Banane Ptit Friquet",343.0,2.8,82.0,0.5,"Carbs",100.0],["15 Fourres Vanille",466.0,5.8,75.0,15.4,"Beverages",100.0],["150G BN Gouter Fourre Pocket 4X2 Fraise",389.0,5.0,71.0,7.4,"Snacks",100.0],["15 saucisses de volaille",272.0,17.6,0.5,22.2,"Carbs",100.0],["15 boulettes pur bœuf",215.0,20.0,0.0,15.0,"Carbs",100.0]]`);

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
