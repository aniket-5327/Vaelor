import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["5 peppermint cobalt",200.0,0.0,80.0,0.0,"Carbs",100.0],["5 pains chocolat + 5 croissants",346.0,6.1,36.0,20.0,"Carbs",100.0],["5 pains choc + 5 croissants",438.0,8.1,43.0,25.0,"Carbs",100.0],["5 Pains orientaux",273.0,7.2,52.8,1.0,"Carbs",100.0],["5 pains chocolat beurre + 5 croissants",324.0,5.5,33.0,19.0,"Carbs",100.0],["5 pains au chocolat pur beurre",388.0,7.7,41.0,21.0,"Snacks",100.0],["5pai au chocolat et 5crossant",368.0,8.5,40.0,19.0,"Carbs",100.0],["5 pains au choc 5 croissants p beurre",379.0,6.7,39.0,21.0,"Carbs",100.0],["5 pains chocolat pur beurre",528.0,9.2,56.0,29.0,"Snacks",100.0],["5 pains au chocolat +5 croissants",453.0,7.7,46.0,26.0,"Carbs",100.0],["5 pains chocolat 5 croissants beurre",448.0,7.7,46.0,25.0,"Carbs",100.0],["5 pains à la creme",302.0,5.3,38.0,14.0,"Carbs",100.0],["#5 - pécan almond granola",535.0,14.0,35.0,36.0,"Beverages",100.0],["5 Pepper Hot Sauce",50.0,3.3,10.0,0.0,"Carbs",100.0],["5PercentNutrition.com - Full As F*CK",0.0,0.0,0.0,0.0,"Fats & Nuts",14.0],["5 PAINS AU CHOCOLAT + 5 CROISSANTS BEURRE",398.0,7.0,41.0,22.0,"Carbs",100.0],["5 parts de flan nature",182.0,3.5,26.0,7.1,"Carbs",100.0],["5 pains au chocolat + 5 croissants pur beurre",255.0,6.2,37.0,20.0,"Snacks",100.0],["5pains au choco + 5croissants",385.0,6.9,40.0,21.0,"Carbs",100.0],["5 Pouletbrust Spiess Telly Cherry",156.0,23.0,0.0,6.9,"Carbs",100.0],["5 petites galettes",513.0,5.9,65.0,25.0,"Carbs",100.0]]`);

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
