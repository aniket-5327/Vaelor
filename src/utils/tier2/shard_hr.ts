import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Hörnli Salat VGN",196.0,4.6,18.2,11.4,"Carbs",100.0],["Härryda Karlson - Rödvin Chorizo",310.0,14.0,2.1,28.0,"Carbs",100.0],["Härkis härkäpapusuikale",254.0,25.0,5.7,14.0,"Carbs",250.0],["Héritage - Jus de pomme et pommette",48.0,0.1,12.0,0.0,"Carbs",250.0],["Hárth - Hot Chocolate Solstice",370.0,10.7,69.3,4.5,"Snacks",100.0],["Hérisson chocolaté",190.5,0.0,14.3,14.3,"Carbs",100.0],["Hériztage - Riz de Camargue long noir complet",347.0,8.1,72.4,4.8,"Beverages",100.0],["Hérissons guimauve et caramel",407.0,3.7,74.5,10.5,"Carbs",100.0],["Hörnchen Nuss-Nougat-Creme",484.0,0.4,51.0,28.0,"Carbs",100.0],["Hörnli Salat",271.0,4.4,20.1,18.7,"Carbs",100.0],["Hörnchen Für Kinder (mit Nuss Nugat Creme",484.0,7.5,50.0,28.0,"Carbs",100.0],["Héritage - Filet de poulet jaune",122.0,22.1,1.0,2.7,"Carbs",100.0],["Hôrecamix",542.0,2.5,6.7,37.0,"Carbs",100.0],["Hérens - Maquereau fumé",286.0,18.3,0.2,23.6,"Protein",100.0],["Hörnchen",361.0,13.0,70.0,2.5,"Beverages",100.0]]`);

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
