import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Wpi (aussie choc malt)",375.0,80.9,3.7,2.1,"Carbs",33.0],["WPrawl FARMS - Kale Greens",47.1,4.0,7.0,1.0,"Beverages",100.0],["ビーレジェンド WPCプロテイン 白バラコーヒー風味",402.0,73.7,12.3,5.3,"Carbs",30.0],["WP8",377.0,77.0,9.6,3.1,"Carbs",100.0],["WP8 myobolic (100% whey protein Fusion )",385.0,78.6,6.1,4.6,"Protein",100.0],["Wpc 80 czekoladowe",411.0,76.0,11.0,7.0,"Carbs",30.0]]`);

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
