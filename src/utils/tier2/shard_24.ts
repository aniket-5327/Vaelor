import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["24 hot dog enriched buns",282.0,7.7,51.3,2.6,"Beverages",39.0],["24 grain & seed bread",279.0,11.6,44.2,8.1,"Beverages",43.0],["24 belgian dark chocolat mints",70.0,1.0,7.0,4.0,"Carbs",100.0],["24 billes coeur poivron marinés",282.0,7.6,4.4,26.0,"Dairy",100.0],["24 chouquettes",442.0,9.9,51.0,22.0,"Carbs",100.0],["24h meal - pasta bolognese",133.0,7.0,9.5,7.0,"Carbs",100.0],["24 OEUF FRAIS",140.0,12.7,0.3,9.8,"Protein",100.0],["24-day advent calendar",500.0,5.0,50.0,25.0,"Beverages",100.0],["24 Carrots - English Muffins",260.0,8.0,50.0,2.0,"Vegetables",50.0],["24 Carrots Bakery - Peanut Butter Cookies",511.6,9.3,58.1,27.9,"Dairy",43.0],["24 Carrots Bakery - Tea Biscuits",347.4,7.4,42.1,16.8,"Beverages",95.0],["24/7 - Tostex 24/7 Peito de peru cream cheese e alho poró",300.0,13.8,27.5,15.0,"Dairy",160.0],["24 Hour Meals - Action Pouch 4 Meals M406",227.2,9.2,27.7,8.8,"Carbs",2002.0],["24 napolitains chocolat noir, lait et blanc, biscut",552.0,6.3,58.6,32.5,"Carbs",100.0],["24 feuilletés saucisse",397.0,15.0,28.0,27.0,"Carbs",100.0],["24 escargots de Bourgogne préparés",337.0,10.0,2.1,32.0,"Carbs",100.0],["24 petits beurre",431.0,7.7,77.0,9.7,"Carbs",100.0],["240g - Confiture de Framboise",170.0,0.7,40.0,0.5,"Beverages",100.0],["24 Moelleux ananas",327.0,4.1,41.0,16.0,"Carbs",100.0],["24 Mini Bouchées",545.0,8.0,48.0,35.0,"Carbs",100.0],["24 moules farcies ail & persil",294.0,9.5,5.1,26.0,"Carbs",100.0],["24 escargots",359.0,8.4,2.5,35.0,"Carbs",100.0],["24 Escargot Lucorum Bourgogne 170G",313.0,10.0,2.5,29.0,"Carbs",100.0]]`);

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
