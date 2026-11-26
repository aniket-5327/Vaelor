import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["X-UP Nutrition - 100% premium Iso protein chocolate flavour",387.0,90.0,1.4,2.0,"Protein",100.0],["X UP Nutrition - Arce caramelsyrup",33.0,0.0,5.1,0.3,"Fats & Nuts",100.0],["X UP Nutrition - Mojo Rojo",96.0,0.0,5.4,10.0,"Fats & Nuts",100.0],["Xucker - Schokodrops weiß",539.0,8.2,47.0,42.0,"Carbs",100.0],["Xuxu",300.0,2.0,13.0,20.0,"Carbs",100.0],["Xuxo relleno de crema",413.0,5.8,49.0,21.0,"Carbs",100.0]]`);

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
