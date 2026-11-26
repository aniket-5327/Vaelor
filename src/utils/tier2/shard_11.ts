import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["11 Authentiques Marrons Glacés",318.0,1.0,73.2,1.2,"Beverages",100.0],["1:1 diet chocolade bar",203.0,12.7,23.7,6.6,"Carbs",57.0],["1:1 - Strawberry",370.4,38.9,38.0,5.9,"Fruits",54.0],["1:1 diet - Strawberry apple bar",374.0,24.0,41.6,10.5,"Fruits",55.0],["1:1 diet - Lemon yogurt bar",210.0,13.8,22.4,6.9,"Dairy",55.0],["1:1 - Blackcurrant & apple",203.0,16.0,25.0,3.4,"Fruits",54.0],["11 Whole Grains Toast",266.7,15.0,40.0,5.0,"Carbs",100.0],["1 & 1 (یک و یک) - Canned Tuna (تن ماهی)",163.6,25.5,0.0,7.3,"Protein",55.0],["1 & 1 (یک و یک) - Solid Light Tuna (In Soybean Oil)",163.6,25.5,0.0,7.3,"Fats & Nuts",55.0],["11er - Rösti croccante",172.0,2.3,26.0,6.0,"Beverages",100.0],["110 graines - Granola chocolat noix de coco",430.0,9.6,55.9,17.9,"Carbs",25.0],["114 g - Käse Gouda aus Ziegenmilch 50 %",390.0,23.1,0.0,33.1,"Dairy",40.0],["118 kcal - Frutti DI MARE",118.0,11.0,2.0,6.3,"Carbs",100.0]]`);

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
