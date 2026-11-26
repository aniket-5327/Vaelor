import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["RJs - RJ’s Bbq Sauce",121.6,0.0,29.7,0.0,"Carbs",100.0],["RJ’s - Soft Eating Licorice Original (Douce Reglisse Orginale)",350.0,2.5,77.5,2.5,"Snacks",100.0],["RJ's - Soft Eating Licorice Raspberry Flavour (Licorice Reglisse Douce Saveur De Framboise)",325.0,2.5,75.0,1.2,"Fruits",100.0],["Rje Trade International Inc. - Cocoa Sante, Hot Cocoa",228.0,5.3,49.1,1.8,"Beverages",57.0],["Rje Trade International Inc. - Midnight coconut",571.4,10.7,25.0,60.7,"Beverages",28.0],["Rje Trade International Inc. - Papa Steve's, No Junk Raw Protein Bars, Dark Chocolate Cherry Cashew",355.0,21.0,43.5,16.1,"Protein",62.0],["Rj's - Hot Peppers in Oil",71.4,0.0,3.6,7.1,"Fats & Nuts",28.0],["R junca - Delpeyrat foie gras entier",544.0,7.5,2.2,56.0,"Carbs",100.0],["R.Junca - Manchons de canard confits sous vide",268.0,27.0,0.0,17.0,"Carbs",100.0],["R.junca",269.0,16.0,5.0,23.0,"Carbs",100.0],["R.Junca - Terrine de canard au magret fume",269.0,16.0,0.5,23.0,"Carbs",100.0],["R.Junca - Terrine Gourmande au vin doux de gascogne",314.0,13.0,2.8,28.0,"Carbs",100.0],["R.Junca - Terrine de campagne au jambon de Bayonne",307.0,16.0,1.0,26.0,"Carbs",45.0],["Rjunca - Foie Gras de Canard Entier",544.0,7.5,2.2,56.0,"Protein",100.0],["R. Junca - Bloc de foie gras de canard",482.0,5.9,2.1,50.0,"Protein",100.0],["R. Junca - Terrine Landaise à l'Ancienne",310.0,11.0,8.0,26.0,"Protein",100.0],["R. Junca - Foie gras de canard",544.0,7.5,2.2,56.0,"Protein",100.0],["R. Junca - Foie gras de canard entier",544.0,7.5,2.2,56.0,"Protein",100.0],["R.Junca - Terrine Landaise à l'Ancienne",310.0,11.0,8.0,26.0,"Carbs",100.0],["R. Junca - Terrines canard au piment d d'espelette",340.0,17.0,0.3,30.0,"Carbs",100.0],["R. Junca - Rillettes pur canard",549.0,17.0,0.2,53.3,"Carbs",100.0],["R.Junca - Crème de canard au Jurançon",363.0,6.4,4.0,36.0,"Carbs",100.0],["R.Junca - Terrine pintade aux pommes et Calvados",243.0,14.0,2.0,20.0,"Carbs",100.0],["R.Junca - Terrine de porc à la ciboulette",223.0,15.0,11.0,17.0,"Protein",100.0],["R.Junca - Rillettes porc piment & jambon",303.0,14.0,5.3,24.0,"Protein",100.0]]`);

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
