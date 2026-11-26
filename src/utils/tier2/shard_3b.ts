import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["3 brochettes de poulet marinées a la provencale",116.0,19.0,1.0,3.8,"Carbs",100.0],["3 Blend protein",391.0,77.0,3.1,5.7,"Protein",100.0],["3Bee - Multifloral Mānuka Honey 50+ Mgo",333.3,0.0,86.7,0.0,"Carbs",15.0],["3B Latte - Squacquerone",276.0,17.0,2.5,22.0,"Dairy",100.0],["3 brochettes de poulet thym citron",108.0,20.0,2.6,1.8,"Carbs",100.0],["3B Latte - Ricotta",171.0,10.0,15.0,14.0,"Dairy",100.0],["3B Latte - RICOTTA DI CAPRA",171.0,9.7,1.5,14.0,"Dairy",100.0],["3 brochettes campagnardes andouillette et saucisse fumée",193.0,10.9,12.2,11.3,"Carbs",100.0],["3 Brochettes de porc à l’antillaise",118.0,17.0,1.2,4.9,"Protein",100.0],["3 brochettes de poulet",107.0,22.4,1.0,1.6,"Carbs",100.0],["3 Brochettes de poulet marine thym citron",107.0,22.4,1.0,1.6,"Carbs",100.0],["3 brochette de porc mariné au paprika",100.0,18.1,1.8,2.4,"Protein",100.0],["3 brochettes de porc mariné au paprika",100.0,18.1,1.8,2.4,"Protein",100.0],["3 BROCHETTES DE BOEUFS",100.0,18.0,1.7,2.4,"Carbs",100.0],["3 brochettes de dinde marinée au curry",94.0,20.4,0.7,1.0,"Carbs",100.0],["3 brochettes de dinde marinee au curry",94.0,20.4,0.7,1.0,"Carbs",120.0],["3B Latte Caseificio - Camembert di bufala",303.0,12.6,0.2,28.0,"Carbs",100.0],["3 brochettes de poulet tomate basilic",105.0,19.0,0.6,2.8,"Carbs",100.0],["3 brochettes de dinde à la provençale",89.0,19.0,1.3,1.2,"Carbs",100.0],["3 brochettes andalouse andouilette et saucisse saurizo",174.0,12.7,0.7,13.4,"Carbs",100.0],["3 brochettes de poulet marinées teriyaki",122.0,18.0,3.1,3.9,"Carbs",100.0],["3 brochettes de poulet marinées thym citron",103.0,19.0,2.1,1.8,"Carbs",100.0],["3 brochettes croustille",303.0,15.8,32.0,25.4,"Carbs",100.0],["3 Bâtonnets Saveur Noix De Coco, Chocolat Blanc",323.0,2.8,31.9,20.3,"Carbs",100.0]]`);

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
