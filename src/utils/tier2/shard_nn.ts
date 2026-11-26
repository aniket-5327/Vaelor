import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Nông Phú - Bún Bò Huế Tươi Rice Vermicelli",76.2,15.2,24.4,0.4,"Carbs",32.8],["n! Nature - Bio N! nature gateau chocolat",405.0,5.1,39.4,24.9,"Beverages",100.0],["N! Nature - Far Breton aux Pruneaux",214.0,4.6,29.4,8.2,"Snacks",95.0],["N! NATURE - Gateau Aux Pommes",301.0,3.4,42.4,11.8,"Beverages",100.0],["N!, N! Nature - Moelleux marrons Chocolat et sa crème de Marrons",183.0,3.7,20.2,9.1,"Snacks",100.0],["n! nature - Dessert Sarrasin-Fruits Rouges",57.9,0.8,13.0,0.3,"Beverages",100.0],["N! Nature - Crème anglaise",104.0,3.0,15.0,3.4,"Dairy",100.0],["N! Nature - Legumes et Tofu a la provencale, bio",99.0,5.4,8.9,4.1,"Protein",100.0],["N! Nature - Risotto aux champignons",149.7,3.9,18.0,6.9,"Vegetables",300.0],["N! Nature - Lasagnes Aubergines & mozzarella",103.0,3.9,11.0,4.5,"Carbs",100.0],["n! nature - Gratin d'aubergine",109.0,3.2,3.7,8.4,"Protein",400.0]]`);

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
