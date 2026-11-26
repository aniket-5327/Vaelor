import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["C. GALDI S.R.L. - Büffel-Mozzarella 52 % (de Campana DOP)",256.0,14.0,0.5,22.0,"Dairy",125.0],["C-gum",171.4,0.0,70.8,0.0,"Carbs",100.0],["CGK Bakery - Veg Manchurian Balls",160.0,2.0,26.0,5.0,"Carbs",50.0],["C.G.C, Sans marque - Duo de Haricots Verts et Beurre coupés",25.4,1.5,3.0,0.2,"Beverages",100.0],["CGC, Sans marque - Haricots verts plats coupés",19.3,1.2,3.4,0.1,"Beverages",100.0],["C.G.C, Sans marque - Petits Pois Extra-Fins et Jeunes Carottes à l'Étuvée",63.0,3.4,8.8,0.6,"Beverages",100.0],["Cgc - Confit de courgettes",78.0,1.4,5.5,4.9,"Carbs",100.0],["C.G.C, Sans marque - Haricots verts extra fins coupés sous vide",26.2,1.9,3.1,0.0,"Beverages",100.0],["C.G.C - Petits Pois extra-fins à l'étuvée",87.5,5.8,11.0,0.9,"Beverages",100.0],["CGC, Sans marque - Aubergines cuisinées",95.6,1.2,6.7,6.6,"Beverages",100.0],["C.G.C., Sans marque - Épinards en branches",33.5,3.4,1.5,0.9,"Beverages",100.0],["C. G. C., VITASIA - Mélange de légumes thaï",69.0,3.3,5.7,2.8,"Beverages",100.0],["C. G. C., CGC - Mélange de légumes Curry",83.0,4.3,5.4,3.7,"Beverages",100.0],["C.G.C, Sans marque - Mélange de légumes curry madras",72.0,2.7,6.8,2.7,"Beverages",100.0],["C.G.C, Sans marque - Cassoulet Sans Marque 425 ML (420 G)",114.3,7.6,7.7,5.9,"Protein",100.0],["CGC, Sans marque - Saucisses cocktail",222.4,11.8,0.6,19.2,"Carbs",100.0],["Cgc - Haricots verts extra-fins coupés BIO",26.0,1.6,3.0,0.2,"Beverages",100.0],["C. Greffe - Vouvray - brut",73.2,0.7,15.7,0.2,"Beverages",100.0]]`);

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
