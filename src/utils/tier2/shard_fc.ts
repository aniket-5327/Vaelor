import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Fco. Montes e Hijos - Butifarra",220.0,17.0,1.8,16.8,"Carbs",100.0],["Fécule de pomme de terre biologique",318.2,0.0,81.8,0.0,"Carbs",100.0],["Fécule de pommes de terre",333.3,0.0,83.3,0.0,"Carbs",100.0],["Fécule de Marante",350.0,0.0,90.0,0.0,"Carbs",100.0],["Fècula de patata",30.0,0.0,0.1,0.0,"Carbs",100.0],["Fécule",324.0,0.0,80.0,0.0,"Carbs",100.0],["Fécule de pomme de terre",340.0,0.0,85.0,0.0,"Beverages",100.0],["FCB, Milbona - Milbona Choco milk",74.0,3.4,11.1,1.5,"Dairy",1000.0],["Fácil & Bom - Espetadas de Peru",203.0,15.0,1.0,15.0,"Carbs",150.0],["FCC GmbH, Meine Käsetheke - Gouda Holland Mittelalt",400.0,25.0,0.0,33.0,"Dairy",100.0],["FCCF, Sans marque - Gouda Holland jeune",367.0,23.0,0.0,30.0,"Dairy",100.0],["FCCF, Sans marque - Mimolette hollandaise (24% MG)",324.0,26.0,0.0,24.0,"Dairy",100.0],["Fcafe",133.0,3.1,17.7,5.4,"Carbs",100.0]]`);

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
