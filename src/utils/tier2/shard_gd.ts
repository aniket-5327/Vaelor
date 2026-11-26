import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["G'Day - Aussie Style Yogurt",123.0,6.2,15.0,4.4,"Dairy",227.0],["G'Day - Raspberry fruit on the bottom aussie style yogurt",123.0,6.2,14.5,4.8,"Dairy",227.0],["G'Day - Blueberry fruit on the bottom aussie style yogurt",128.0,6.2,15.4,4.8,"Dairy",227.0],["GDK - Doner Gym Box",232.6,14.3,6.4,16.7,"Carbs",230.0],["GDK - German Döner Kebab - Beef",261.6,10.2,19.0,15.9,"Protein",401.0],["GDM - Organic Fresh Sparagus",20.1,2.2,3.9,0.1,"Carbs",134.0],["G. Detou - Myrtilles",255.1,0.6,23.7,16.9,"Beverages",100.0],["Gdhd",623.0,5.1,44.0,47.0,"Carbs",100.0],["G.Dunoy, Guillaume dunoy - Bloc de Foie Gras de Canard",472.0,5.4,1.7,49.2,"Protein",40.0],["G.Dunoy, Guillaume Dunoy, Les creations - BLOC de foie gras de canard avec morceaux - 200 g (FDR)",479.0,6.4,2.2,49.4,"Protein",100.0]]`);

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
