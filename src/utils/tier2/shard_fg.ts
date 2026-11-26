import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["fgfj",325.0,0.0,80.0,0.0,"Carbs",100.0],["FGO - Hibiscus Tea",0.0,0.0,0.0,0.0,"Beverages",100.0],["FGF - Pumpkin Muffin",336.3,4.4,45.1,15.9,"Carbs",113.0],["FGF Brands - Lemon Poppy Seed Muffins",390.0,6.0,47.0,20.0,"Fats & Nuts",100.0],["Fgf Brands Inc. - Banana Nut Muffins",360.0,5.0,42.0,19.0,"Fruits",100.0],["FGF - Gingerbread muffins",380.0,5.0,47.0,19.0,"Carbs",100.0],["FGF - Chocolate Raspberry Muffin",350.0,5.0,50.0,15.0,"Snacks",100.0],["Fgf Brands Inc. - Caramel Brown Sugar Muffins",390.0,5.0,48.0,19.0,"Carbs",100.0]]`);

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
