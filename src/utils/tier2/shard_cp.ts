import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Cpmpliments - Compliments Restaurant Hot Salsa",33.3,1.7,8.3,0.0,"Carbs",60.0],["Câpres capucines",0.0,2.0,0.0,0.0,"Carbs",100.0],["Câpres",0.0,2.0,0.0,0.0,"Carbs",100.0],["Câpres marinées",33.3,2.7,6.7,0.0,"Carbs",100.0],["Cèpes Séchés",267.0,20.0,25.0,1.0,"Carbs",100.0],["CP - Steamed Glutinous Rice & Pork Shumai",270.0,6.0,39.0,10.0,"Protein",100.0,25.0],["CP OVOS - Albumina",344.0,80.0,6.0,0.0,"Carbs",100.0],["C.P. Food Products Inc. - Cooked Medium Shrimp",119.0,25.0,0.0,1.8,"Protein",84.0],["CP authentic Asia - Shrimp wonton Tom yum soup",84.6,3.1,10.4,3.5,"Protein",260.0],["CPJ - All Beef Burgers",247.1,17.6,9.4,15.3,"Protein",85.0],["Cèpes France CAT 1 ~3kg",21.7,2.4,1.9,0.2,"Beverages",100.0],["Cápsulas cortado descafeinado Baqué",29.0,1.5,2.0,1.4,"Beverages",100.0],["Câprons",34.0,1.9,2.4,0.7,"Carbs",100.0],["CP - mala chicken hearts",165.0,16.1,5.9,8.5,"Protein",80.0],["Cèpes Tête noire",437.0,3.0,1.7,46.4,"Beverages",100.0],["Câpres Capotes au vinaigre",34.0,1.3,5.9,0.6,"Beverages",100.0],["Câpres au vinaigre",36.0,1.3,5.9,0.6,"Beverages",100.0],["Cèpes extra séchés",293.0,28.2,28.4,3.4,"Beverages",100.0],["Cèpes de France séchés",293.0,28.2,28.4,3.4,"Beverages",100.0],["Câpres surfines bio au vinaigre",35.0,1.7,4.6,0.0,"Beverages",100.0],["Câprons au vinaigre",42.0,0.7,3.8,0.5,"Beverages",100.0],["Cèpes séchées à mouliner",292.0,27.4,28.9,2.6,"Carbs",100.0],["Cèpes séchés a mouliner",292.0,27.4,28.9,2.6,"Carbs",100.0],["Câpres surfines au vinaigre",33.0,2.2,3.3,0.5,"Beverages",100.0]]`);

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
