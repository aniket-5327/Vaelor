import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Fdp",354.0,14.0,38.0,16.0,"Carbs",130.0],["F-DIAZ LA FRUTA DE MÉXICO - F-DÍAZ LA FRUTA DE MÉXICO",41.7,0.2,8.8,0.0,"Beverages",100.0],["F-Diaz Mango",50.4,0.3,12.8,0.0,"Beverages",100.0],["F-DIAZ LA FRUTA DE MÉXICO - F-DIAZ SABOR FRESA",24.4,0.3,5.3,0.0,"Beverages",100.0],["F. Díaz - Concentrado de Horchata",0.0,0.0,0.1,0.0,"Carbs",100.0],["F-DÍAZ LA FRUTA DE MÉXICO - F-DIAZ LA FRUTA DE MÉXICO",34.0,0.1,7.9,0.0,"Beverages",100.0],["F-Diaz Tamarindo",56.1,0.6,12.4,0.0,"Beverages",100.0],["F-diaz - F-Díaz Concentrado de Jamaica",15.2,0.1,3.7,0.0,"Beverages",100.0],["F-diaz Horchata",4.8,0.0,1.2,0.0,"Beverages",100.0],["FDC Nutrition - Collagen",358.3,91.7,0.0,0.0,"Fats & Nuts",12.0],["FDC - Pat' à tartiner du Jura",276.0,6.4,51.0,5.0,"Snacks",100.0],["FDG - Filet émincé de poulet au curry",124.0,22.0,1.9,3.0,"Protein",100.0],["Fåddman - Rökt Fläskytterfilé",130.0,19.0,1.9,5.6,"Carbs",100.0],["Fådman - Rökt Fläskytterfilé",130.0,19.0,1.9,5.6,"Carbs",100.0],["Fåddman - Rökt sida i bit",350.0,13.0,0.5,33.0,"Carbs",400.0],["Fåddman - Kassler",126.0,18.6,1.9,5.6,"Carbs",100.0],["FDL, Levasseur, Savencia - Demi Pont L'eveque AOP",298.8,22.0,0.5,23.2,"Dairy",100.0],["FDC, Sans marque - Petit Tourtain (33% MG)",369.0,17.0,1.0,33.0,"Dairy",100.0],["FDC, Sans marque - Tourtain (33% MG)",369.0,17.0,1.0,33.0,"Dairy",100.0],["FDL, Père Eugène - Livarot AOP - Fromage petit au lait cru",294.0,24.0,0.5,22.0,"Dairy",100.0],["FDL - Camembert",293.0,21.0,0.5,23.0,"Dairy",100.0],["FDL, Lactalis - Pavé d'Auge",298.0,22.0,0.5,23.0,"Dairy",100.0]]`);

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
