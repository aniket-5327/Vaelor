import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["3 Toques - 6 bouchées à garnir 3 TOQUES",524.0,8.4,44.0,34.6,"Beverages",25.0],["3 toques - Bouchées à garnir",524.0,8.4,44.0,34.6,"Beverages",25.0],["3 Toques - Profiteroles à Garnir, 24 Pièces",513.0,16.1,33.6,34.6,"Dairy",100.0],["3 Toques - Tartelettes Feuilletees LS 3 Toques X 9 99G",516.0,8.3,53.1,29.3,"Carbs",12.5],["3 Toques - 12 mini tartelettes",495.0,7.7,55.8,26.3,"Carbs",100.0],["3 Toques - 12 Toasty Fleur à Garnir",458.0,8.3,68.7,16.1,"Snacks",100.0],["3 toques - 6 bouchées carrées au beurre à garnir",558.0,7.8,40.9,39.9,"Beverages",25.0],["3 Toques - Tarte sablée",498.0,2.7,58.8,25.4,"Carbs",100.0],["3toques - 4 quiches au blé complet",504.0,7.3,52.8,28.5,"Carbs",100.0],["3 Toques - Etui 8 Choux",542.0,17.0,35.0,36.0,"Carbs",100.0],["3 Toques, maitre patissier - Königinpasteten",524.0,8.4,44.0,34.6,"Carbs",25.0],["3 Toques - Les Essentiels - Bouchées feuilletées",567.0,8.1,41.0,40.7,"Beverages",100.0],["3Toques - Bouchées feuilletées",567.0,8.1,41.0,40.7,"Beverages",26.5],["3 toques - Vol-au-vent au beurre",553.0,7.1,40.4,39.9,"Beverages",100.0],["3 Toques - Les 3 Toques Sweet Tartlettes 9 Piece",497.0,7.1,59.0,25.0,"Snacks",24.0],["3Toques - Vol-au-vant",567.0,8.1,41.0,40.7,"Carbs",100.0],["3 Toques - Vol-au-Vent",567.0,8.1,41.0,40.7,"Carbs",26.5],["3 Toques - Petites Charlottes aux œufs frais",353.0,7.7,71.4,4.0,"Snacks",100.0],["3 Toques - Cornets assortis",390.0,10.0,79.0,2.9,"Carbs",100.0]]`);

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
