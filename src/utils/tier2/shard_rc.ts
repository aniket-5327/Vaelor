import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["RcOcio control de peso capuchino",380.0,38.0,38.0,7.9,"Carbs",40.0],["RC Curry",79.0,2.3,15.0,0.8,"Carbs",100.0],["RécréaChoc",507.0,6.9,64.8,23.9,"Carbs",100.0],["RCSS - Texas-Style Sesame Seed Hamburger Buns",298.5,9.0,53.7,5.2,"Fast Food / Rest.",67.0],["Récolte de poires, citrouilles et bananes",62.5,0.6,14.1,0.3,"Carbs",100.0],["Récolte canadienne",85.7,5.0,8.6,3.2,"Carbs",100.0],["R-C Ranch Texas Craft Meats - R-C Ranch Wagyu beef jerky- Texas Original",392.9,35.7,3.6,25.0,"Protein",28.0],["RécréaChoc chocolat noir",500.0,6.0,63.4,23.9,"Carbs",100.0],["RC - Whey protein Vanilla Ice cream",378.4,54.1,35.1,2.7,"Protein",37.0],["Récré",44.0,0.6,10.2,0.0,"Carbs",100.0],["Récré olé",113.0,2.9,18.0,3.4,"Carbs",100.0],["Récemment consommé - Beurre gastronomique demi sel",725.0,0.7,0.5,80.0,"Dairy",100.0],["R Carvalho - S.F SALG PASTEL DE CARNE",406.0,13.0,34.0,24.0,"Carbs",120.0],["Rückert - Alt Mecklenburger",328.0,23.0,0.5,26.0,"Dairy",100.0],["Rücker - Alter Schwede",347.0,21.0,0.5,29.0,"Dairy",100.0],["Récolte Dorée",1.0,0.1,0.0,0.0,"Carbs",100.0],["Récré - Jus d'orange A base de jus d'orange concentré, 1L",44.0,0.6,10.2,0.0,"Beverages",100.0],["Récré - Jus de pamplemousse",42.0,0.3,9.9,0.1,"Beverages",100.0],["Récré - Nectar d’orange 1L",40.0,0.3,9.5,0.0,"Beverages",100.0],["Récré nectar orange 20cl",40.0,0.3,9.5,0.0,"Beverages",100.0],["Récré - Nectar multifruits",43.0,0.2,10.3,0.0,"Beverages",100.0],["Récré - Nectar abricot",48.0,0.5,11.4,0.0,"Beverages",100.0]]`);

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
