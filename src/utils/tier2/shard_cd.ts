import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Código asado",62.0,18.0,0.5,8.0,"Carbs",100.0],["CD'ICI boisson",30.0,0.3,6.9,0.0,"Carbs",100.0],["Cédrat Poivre Timut Chocolat noir d'Haiti",251.0,1.2,50.0,5.0,"Carbs",100.0],["CDHV - Résine des Voges- fabrication artisanale",385.0,0.5,96.2,0.5,"Snacks",100.0],["CDHV - Bergamotes",385.0,0.5,96.2,0.5,"Carbs",100.0],["Cdvh framboise",385.0,0.5,96.2,0.5,"Carbs",100.0],["Cdhv 4 fleurs",385.0,0.5,96.2,0.5,"Carbs",100.0],["CDHV - Mélange special hiver.",385.0,0.5,96.2,0.5,"Carbs",100.0],["CDHV - Brisures de bonbons CDHV pour infusions",386.0,0.5,96.5,0.5,"Snacks",100.0],["CDT ~ Dimitriu's Products",374.0,26.0,42.0,9.8,"Carbs",100.0],["CDHV GINGEMBRE",385.0,0.5,96.2,0.5,"Carbs",100.0],["Códillo asado",46.0,18.0,0.5,8.0,"Carbs",100.0],["Códillo de cerdo",199.0,17.0,3.0,13.0,"Carbs",100.0],["Código de cerdo",199.0,17.0,3.0,13.0,"Carbs",100.0],["CD S.A. - Krem kakaowy z orzechami laskowymi",566.0,2.5,60.0,36.0,"Carbs",100.0],["CDHV - Croquante aux cacahuetes",414.0,1.9,92.0,4.5,"Snacks",100.0]]`);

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
