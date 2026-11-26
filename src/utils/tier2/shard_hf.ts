import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Höfler - Kürbisknabberkerne",580.0,20.0,22.0,44.0,"Carbs",100.0],["HFC - Organic Eggs",146.6,12.1,0.9,10.3,"Protein",116.0],["H-Fettarme Milch laktosefrei",47.0,3.4,4.9,1.5,"Dairy",100.0],["Höfstädter - Sous Vide Spare Ribs Bbq",140.0,16.0,7.4,5.1,"Carbs",100.0],["Hüft steak",102.0,21.0,0.0,2.0,"Beverages",100.0],["Höflinger Mülle GmbH - Kirsch Vanille Plunder",303.0,6.8,56.0,5.2,"Carbs",100.0],["Höflinger Müller GmbH - Isartaler Brot",253.0,6.7,34.0,9.5,"Carbs",250.0],["Höflinger Müller - Toasty Cheese",272.9,10.0,27.0,13.0,"Dairy",133.0],["Höflmaier - Bio Emmentaler",395.0,29.0,0.0,31.0,"Carbs",100.0]]`);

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
