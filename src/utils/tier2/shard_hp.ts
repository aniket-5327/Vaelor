import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["HP Sauce",133.3,1.3,33.3,0.0,"Carbs",100.0],["H.Parain - Miel de montagne",326.0,0.6,81.7,0.0,"Snacks",100.0],["H.Piquet - Pâté de Foie Garanti Pur Porc",191.3,18.9,5.1,16.2,"Protein",100.0],["HP Juniper - Non-alcoholic Tequila",7.2,0.0,1.7,0.0,"Carbs",83.0],["HP Juniper - Classic Gin & Tonic",9.0,0.0,2.0,0.0,"Carbs",355.0],["Hépar",0.0,0.0,0.0,0.0,"Beverages",100.0],["Hépar - Eau minérale naturelle (6 x 1 L) Hépar",0.0,0.0,0.0,0.0,"Beverages",100.0],["Hépar /Eau minéral naturel /mini dose",0.0,0.0,0.0,0.0,"Beverages",33.0],["H. Piquet - Pâté recette béarnaise",411.0,12.0,30.0,39.0,"Protein",180.0],["H. Piquet - Jambonneau à l'ancienne",135.0,21.0,0.5,5.6,"Carbs",100.0],["H. Piquet - Fritons de canard. Recette Périgourdine",256.0,21.0,0.5,19.0,"Carbs",100.0],["H Piquet - Mogettes de Vendée cuisinées à la tomate",78.0,5.6,13.0,0.5,"Beverages",100.0],["H.Piquet - Pâté de foie pur porc",404.0,13.0,3.8,37.0,"Protein",90.0],["H. Piquet - Paté De Foie De Volaille",396.0,11.0,4.2,37.0,"Carbs",100.0],["H. Piquet - Pâté piquant au poivre vert",438.0,12.0,2.9,42.0,"Carbs",100.0]]`);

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
