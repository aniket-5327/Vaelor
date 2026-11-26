import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Cône orange",231.0,2.6,37.4,8.0,"Fruits",100.0],["CN - Fusilli",354.0,12.0,72.0,1.0,"Carbs",100.0],["Cônes citron citron vert",205.0,1.4,39.0,4.5,"Carbs",74.0],["Cônes Glacé Piccola Mini x12",346.0,4.4,39.0,18.0,"Carbs",100.0],["Cônes patissiers",403.0,6.8,82.0,5.3,"Carbs",100.0],["Cône saumon fumé",130.0,8.1,1.9,10.0,"Carbs",100.0],["Cônes caramel au beurre salé",289.0,3.9,41.0,12.0,"Carbs",100.0],["Cônes citron framboise",232.0,2.2,39.9,6.8,"Dairy",100.0],["Cône café",259.0,2.2,38.0,10.5,"Carbs",100.0]]`);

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
