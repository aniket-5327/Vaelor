import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Döner-Laden - Dürüm",176.0,12.0,25.0,10.0,"Carbs",100.0],["Dneedos Bagels - french toast",271.6,8.6,55.6,1.2,"Beverages",81.0],["DNS - Dilate Liquid Pump",266.7,0.0,66.7,0.0,"Carbs",15.0],["D - Natural Almonds",620.0,22.0,22.0,50.0,"Beverages",50.0],["D'Natural - Watermelon Juice",31.2,0.0,7.8,0.0,"Beverages",320.0],["Dînette caramel beurre salé",116.0,3.4,19.6,2.7,"Carbs",100.0],["Dünne mettenden",294.0,23.0,1.0,22.5,"Carbs",50.0],["Dünne Stracke",396.0,23.9,0.6,33.3,"Carbs",100.0],["Dänischer Danablu",341.0,20.0,0.5,29.0,"Dairy",100.0],["Döner",383.0,9.0,80.0,11.0,"Carbs",100.0],["DNS",270.0,5.0,37.0,11.0,"Carbs",100.0]]`);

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
