import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Ffit365 Fresh Fuel - Cold-pressed Organic Australian Tropical Bliss",17.5,1.1,6.5,0.2,"Carbs",355.0],["F&F - Salt Water Taffy",400.0,0.2,85.0,7.5,"Beverages",40.0],["F&F jumbo copkies - Oatmeal Rasin Cookie",453.3,8.0,68.0,17.3,"Snacks",75.0],["F&F Enterprises - Rawk Star Creations, Sparkling Probiotic Kefir",7.0,0.0,1.7,0.0,"Dairy",356.0],["F’fth Seaon - Crunchy Sesame salad kit",144.5,3.5,22.0,4.6,"Vegetables",173.0],["F-Factor fiber protein bar",180.0,20.0,27.0,5.0,"Protein",100.0],["FF slices citrate emmental",255.0,17.0,4.0,19.0,"Carbs",100.0],["FF SLICES CITRATE",255.0,17.0,4.0,19.0,"Carbs",100.0],["FF Frischfleisch AG - Rinds-Saftplätzli",100.0,22.0,0.5,1.0,"Carbs",100.0],["Ffhjdt",18.0,1.0,2.0,5.0,"Carbs",100.0]]`);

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
