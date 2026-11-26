import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Vuestra - Strawberry Tart Cookie",388.1,7.1,52.4,16.7,"Snacks",42.0,14.0],["Vumami Foods - Umami Bomb Shiitake Chili Oil",326.7,6.7,13.3,26.7,"Fats & Nuts",15.0],["Vukoo - Banana Nut Protein Bar",352.9,22.4,47.1,8.2,"Protein",85.0],["Vuande séchée",185.0,40.0,1.0,2.5,"Carbs",100.0],["Vu - Emmental",380.0,27.0,0.5,30.0,"Dairy",100.0],["Vulkanhof Eifelwürze - Ziegenschnittkäse",324.0,22.4,0.5,25.4,"Carbs",100.0],["Vuez - Chocolat Dark chocolat",612.0,8.0,22.0,50.0,"Snacks",100.0]]`);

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
