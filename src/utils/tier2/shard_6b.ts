import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["6 beignes creme framboise",400.0,4.0,46.0,22.0,"Carbs",100.0],["6 brownies chocolat décongelés",470.0,5.8,45.0,29.0,"Snacks",100.0],["6 Brownies chocolat (décongelés)",464.0,5.8,45.0,28.0,"Carbs",100.0],["6 Briochettes fourrées chocolat",433.0,8.3,51.0,21.0,"Snacks",100.0],["6 Beignets Pomme / Appel",282.0,6.1,41.0,8.7,"Snacks",100.0],["6 brioch'bretzels",306.0,8.8,52.2,6.3,"Carbs",67.0],["6 Bunte Eier",153.0,13.0,0.6,11.0,"Carbs",100.0],["6 Briochettes Éclats de Chocolat Noir Pur Beurre",380.0,8.6,51.8,14.4,"Snacks",60.0],["6 beignets pomme",310.0,6.7,49.0,9.7,"Snacks",100.0],["6 beignets fourrés à la framboise",318.0,6.7,50.0,9.7,"Snacks",100.0],["6 beignets abricot",315.0,6.7,50.0,9.7,"Carbs",100.0],["6 Batonnets Cars Fraise / Choco Disney",63.0,1.0,9.3,2.4,"Carbs",100.0],["6 beignets de crevette panes",306.0,8.2,31.0,16.0,"Carbs",100.0]]`);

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
