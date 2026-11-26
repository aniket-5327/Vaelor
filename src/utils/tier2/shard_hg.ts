import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["högrevspuck",190.0,18.0,0.1,13.0,"Carbs",100.0],["HGEL energia",161.0,0.2,40.0,0.0,"Carbs",100.0],["Höganäs chocolate Brunnby",560.0,7.5,43.0,38.0,"Snacks",100.0],["Hügli Nahrungsmittel GmbH, Kania - Bio Vollkorn Bratlinge mexikanische Art",350.0,13.2,56.1,5.6,"Beverages",100.0],["Hügli Nahrungsmittel, Kania, Lidl - Brühe Gemüse",3.0,0.0,0.7,0.0,"Beverages",10.0],["Hügelländer - Mini Wiener",287.0,12.3,1.1,26.0,"Carbs",100.0],["HGB Baguette 330g",245.0,7.3,50.3,0.9,"Carbs",100.0],["Hígados y corazones de pollo",120.0,17.0,0.8,5.3,"Carbs",100.0],["Hígados menudillos",120.0,17.0,0.8,5.3,"Carbs",100.0],["Hígado menudillos",120.0,17.0,0.8,5.3,"Carbs",100.0],["Hígados y corazones pollo",120.0,17.0,0.8,5.3,"Carbs",100.0],["Hígado menudillo",120.0,17.0,0.8,5.3,"Carbs",100.0],["Hígado de cerdo",120.0,21.4,0.0,3.7,"Carbs",100.0],["Hígado de ternera",133.0,21.0,1.9,4.5,"Carbs",100.0],["Hígado menudillos de Pollo",117.0,19.0,0.7,3.9,"Carbs",100.0],["Hígados de pollo",120.0,0.2,0.8,5.3,"Carbs",100.0],["Hígado de pollo",120.0,17.0,0.8,5.3,"Carbs",100.0],["Hígado cerdo",134.0,21.4,0.0,3.6,"Carbs",100.0],["Hígado de cordero",138.0,21.0,2.2,5.0,"Carbs",100.0],["Hgenfeanz",340.0,20.6,10.0,20.7,"Carbs",100.0]]`);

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
