import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["U - 100% pur jus Multifruits",76.0,0.8,17.0,0.5,"Beverages",100.0],["U - 1/2 bûche du micron aux céréales",314.0,6.6,32.1,2.3,"Carbs",100.0],["U - 1 Basse côte** Charolais",229.0,19.0,0.0,17.0,"Protein",100.0],["U - 1 Rumsteck",115.0,23.0,0.6,2.3,"Protein",100.0],["U - 100% Coeur de Frisée - Sachet 200g",14.0,1.3,0.3,0.2,"Beverages",100.0],["U - 100% coeur de frisée blanc",14.0,1.3,0.3,0.2,"Carbs",100.0],["U - 100% pur jus Pomme Framboise Aronia",43.1,0.2,10.1,0.1,"Beverages",200.0],["U - 100% pur jus Pomme Pêche Abricot",42.4,0.3,9.8,0.0,"Beverages",200.0],["U - 100% pur jus multi fruit",101.0,0.3,12.0,5.0,"Fruits",100.0],["U - 10 Crêpes jambon fromage",155.1,6.8,17.8,6.1,"Dairy",50.0],["U - 16 Pots Pomme",58.0,0.4,12.0,0.6,"Beverages",100.0],["U - 100% pur jus multifruits/eau de coco bouteille de 1l",34.0,0.5,7.9,0.5,"Beverages",150.0],["U - 100% pur jus de fruits pomme/eau de coco/poire bouteille de 1L",35.0,0.5,8.2,0.5,"Beverages",100.0]]`);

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
