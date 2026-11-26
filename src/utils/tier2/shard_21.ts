import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["21st Century Snack Foods - Sour Gummies",375.0,4.7,93.8,0.0,"Snacks",64.0,5.3],["21 grain & seeds bread, 21 grain & seeds",312.0,12.5,52.1,7.3,"Beverages",48.0],["212 Salsa - Smoked Heirloom Tomato Salsa",33.3,0.0,6.7,0.0,"Vegetables",30.0],["ヤオコー - 21世紀の海苔塩からあげM",208.0,20.0,12.4,8.7,"Carbs",100.0],["215969029126",186.0,17.0,2.4,12.0,"Carbs",100.0],["伊達コスモス21 - 野菜を食べるスープ とうきびさん",70.0,2.3,10.1,2.1,"Carbs",100.0],["伊達コスモス21 - 野菜を食べるスープ トマトさん",64.0,1.2,9.3,2.4,"Carbs",100.0],["21st Century - Herbal Slimming Tea, Honey Lemon",0.0,0.0,0.0,0.0,"Beverages",100.0],["21st Century - Herbal Slimming Tea, Peach-Apricot",1.0,0.1,0.2,0.0,"Beverages",100.0],["21st Century - Calcium Plus D3, 1000 mg",0.0,0.0,0.0,0.0,"Carbs",100.0],["21",388.0,27.2,35.3,12.0,"Carbs",100.0],["21 Plus - Chicken",116.6,21.6,1.0,2.9,"Protein",140.0],["21 Plus - Quinoa And Edamame With Diced Chicken",161.0,11.6,10.6,8.2,"Protein",100.0],["21 PLUS - 椒麻雞胸肉",117.0,23.6,1.6,1.8,"Carbs",100.0],["21 Plus - Chicken Spicy",117.0,23.6,1.6,1.8,"Protein",100.0],["2 / 1 Cornichon 120 / 130 Maille",15.0,1.0,1.5,0.5,"Beverages",100.0]]`);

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
