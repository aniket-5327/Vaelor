import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["6 Maki / 6 california",197.0,7.4,27.0,6.5,"Carbs",100.0],["6 muffins assortis",426.0,3.3,50.0,23.0,"Carbs",100.0],["6 madeleines vanille et creme brulée",448.0,5.4,43.0,28.0,"Carbs",100.0],["6 muffins assortis aux éclats de chocolat",426.0,3.3,50.0,23.0,"Carbs",100.0],["6 muffins fruit du jardin décongelés",380.0,4.7,48.0,17.0,"Fruits",100.0],["6 meringues parfum vanille",282.0,3.6,67.0,0.0,"Snacks",100.0],["6 mini wraps blé nature",333.0,7.8,56.1,8.2,"Carbs",100.0],["6 mini tropéziennes pralinés",316.0,4.7,40.0,15.0,"Snacks",100.0],["6 macaton gourmands",403.0,9.0,55.0,16.0,"Carbs",100.0],["6 mini bouchées à la reine",340.0,7.4,25.0,23.0,"Carbs",100.0],["6 meaty crisps",530.0,6.3,55.9,30.0,"Carbs",100.0],["6 mini saucisses porc et boeuf persilee",216.0,15.2,2.5,16.1,"Carbs",100.0],["6 mini saucisses porc et bœuf persillée",216.0,15.2,2.5,16.1,"Carbs",100.0],["6 merguez porc",239.0,15.0,2.4,19.0,"Carbs",100.0],["6 merguez",246.0,15.0,8.3,20.0,"Carbs",100.0],["6 merguez porc et boeuf",246.0,15.0,1.1,20.4,"Carbs",100.0],["6 mini bavarois au chocolat",406.0,4.0,31.0,28.0,"Carbs",100.0],["6 mini moelleux au chocolat",458.0,6.6,48.0,26.0,"Carbs",100.0],["6 mini tropeziennes Nature",286.0,3.8,41.0,12.0,"Snacks",100.0],["6 mini gaches",383.0,9.0,52.3,15.8,"Carbs",100.0],["6 MACARONS",400.0,9.4,57.0,15.0,"Carbs",100.0],["6 Merguez de poulet",259.0,15.8,0.0,20.8,"Carbs",100.0]]`);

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
