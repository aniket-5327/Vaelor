import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["7up zero sugar",2.0,0.0,0.0,0.0,"Beverages",100.0],["7up mini zero sugar",2.0,0.0,0.0,0.0,"Carbs",100.0],["7up",44.0,0.0,11.0,0.0,"Beverages",100.0],["7up Soft Drink Regular Can",44.0,0.0,11.0,0.0,"Beverages",100.0],["7up mini",44.0,0.0,11.0,0.0,"Beverages",150.0],["7Up ZERO",18.0,0.0,0.0,0.0,"Carbs",100.0],["7up - Selection cup",0.0,0.0,0.0,0.0,"Carbs",100.0],["7up - SVNS Hard Original",42.3,0.0,0.8,0.0,"Carbs",355.0],["7 Up",38.9,0.0,10.3,0.0,"Beverages",591.0],["7up - 7 up",39.4,0.0,10.4,0.0,"Carbs",100.0],["7 up Zero",0.0,0.0,0.0,0.0,"Carbs",100.0],["7 up - 7up zero",0.8,0.0,0.0,0.0,"Carbs",100.0],["7Up,Pepsico - Zero Sugar 7Up Mini Cans",0.0,0.0,0.0,0.0,"Beverages",222.0],["7 up - 7up",39.4,0.0,10.4,0.0,"Carbs",100.0],["7up - Breuvage",40.5,0.0,10.4,0.0,"Carbs",100.0],["7up zéro",0.0,0.0,0.0,0.0,"Carbs",100.0],["7UP - Zero Sugar Cranberry",0.0,0.0,0.0,0.0,"Fruits",355.0],["7up Cranberry Zero Sugar Mini can",0.0,0.0,0.0,0.0,"Fruits",222.0],["7Up - Diet up",0.0,0.0,0.0,0.0,"Beverages",340.2],["7up - Tropical",39.4,0.0,10.7,0.0,"Beverages",355.0],["7up cherry free",0.6,0.0,0.0,0.0,"Beverages",100.0],["7 up - Lemon citronnade gazeuse",19.0,0.1,4.5,0.0,"Carbs",100.0],["7up Zero Sugar Lemon Lime Soda",0.0,0.0,0.0,0.0,"Beverages",355.0],["7up - 7-up Soda Cherry",39.4,0.0,11.0,0.0,"Beverages",355.0],["7up - ZERO SUGAR CHERRY SODA",0.0,0.0,0.0,0.0,"Beverages",100.0],["7up.",263.2,0.0,63.2,0.0,"Carbs",100.0],["7up diète",0.0,0.0,0.0,0.0,"Carbs",100.0],["7 Up, 7 UP Cherry - Cherry 7up On The Go",5.0,0.0,2.0,0.0,"Beverages",2.2],["7up, Seven Up - 7up mojito",45.0,0.0,11.2,0.0,"Carbs",100.0],["7UP saveur mojito offre spéciale 8 x 33 cl",29.0,0.0,7.0,0.0,"Carbs",330.0],["7UP Free 1 L",0.1,0.0,0.0,0.0,"Carbs",250.0],["7UP saveur mojito citron vert & menthe 33 cl",29.0,0.0,7.0,0.0,"Beverages",330.0],["7UP Cherry 33 cl",41.0,0.0,10.2,0.0,"Beverages",330.0],["7UP saveur cocktail exotique 33 cl",44.0,0.0,10.9,0.0,"Beverages",330.0],["7UP saveur mojito citron vert & menthe 7 x 33 cl + 1 offerte",29.0,0.0,7.0,0.0,"Carbs",330.0],["7UP Free saveur citron & citron vert 5 x 1,5 L + 1 offerte",0.1,0.0,0.0,0.0,"Carbs",250.0],["7UP saveur citron & citron vert 7 x 33 cl + 1 offerte",19.0,0.0,4.6,0.0,"Carbs",330.0],["7UP Free goût citron citron vert cerise 1,5 L",0.6,0.0,0.0,0.0,"Beverages",250.0],["7UP Free saveur citron & citron vert 50 cl",0.1,0.0,0.0,0.0,"Beverages",250.0],["7UP saveur citron & citron vert 10% offert 12 x 33 cl",19.0,0.0,4.6,0.0,"Beverages",330.0],["7UP - 1,5 L 7UP MOJITO ZERO",1.0,0.0,0.0,0.0,"Beverages",100.0],["7UP - Saveur cherry",0.6,0.0,0.0,0.0,"Carbs",100.0],["7up saveur mojito",4.0,0.0,0.0,0.0,"Beverages",100.0],["7Up SAVEUR CITRON & CITRON VERT",19.0,0.0,4.6,0.0,"Carbs",100.0]]`);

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
