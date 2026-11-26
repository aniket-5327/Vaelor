import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["p - Diced Tomatoes",20.7,0.8,4.1,0.0,"Beverages",121.0],["PDT THON AIL ET CIBOULETTE",150.0,4.6,9.4,10.0,"Carbs",100.0],["PDT RONDE AU FOUR",200.0,1.9,14.0,15.0,"Carbs",100.0],["Pé de moça",530.0,12.0,60.0,27.0,"Carbs",20.0],["PDT Trésor Gros Calibre Lavée 10kg",80.5,1.8,16.7,0.3,"Beverages",100.0],["PDT THON / POULET ROTI",147.0,16.0,3.3,7.7,"Carbs",100.0],["PDT au thon naturel",145.0,6.2,9.0,9.0,"Carbs",100.0],["Pédelhez - Farce catalane prête à cuire",181.2,24.8,3.5,8.0,"Carbs",100.0],["Pédelhez - Fuet catalan",526.0,25.0,3.0,50.0,"Carbs",100.0],["Pédelhez - Boudin de Viande Plancha",239.0,17.0,0.0,19.0,"Carbs",100.0],["Pédelhez - Pâté de campagne catalan",340.0,15.0,1.7,30.0,"Protein",100.0],["Pá d’aigua",277.0,14.0,50.0,1.8,"Carbs",100.0],["Pdt Raclette / Charlotte,",80.0,1.9,17.9,0.7,"Carbs",100.0],["Pdt Franceline 2, 5Kg,",80.0,1.9,17.9,0.7,"Carbs",100.0]]`);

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
