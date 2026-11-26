import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["السعر 17 ريال - مسحوق كاري",333.3,0.0,66.7,16.7,"Beverages",100.0],["1.75l arizona green tea",20.0,0.0,5.0,0.0,"Beverages",100.0],["17 cooks - Mexican 7 Layer Dip",200.0,6.7,6.7,15.0,"Carbs",30.0],["17 Cooks - Squash And Apples",30.0,0.5,6.5,0.5,"Fruits",200.0],["17 Cooks - Beef Chili",88.0,9.2,6.8,3.2,"Protein",250.0],["1,75lb candy jar",325.0,2.5,75.0,0.0,"Snacks",100.0],["1791 - Camembert",265.0,19.0,0.5,21.0,"Dairy",30.0]]`);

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
