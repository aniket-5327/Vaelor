import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["A.1. - Original Sauce",88.2,0.0,17.6,0.0,"Carbs",17.0],["A.1 - Sweet chili garlic sauce",138.9,0.0,33.3,0.0,"Snacks",18.0],["A+1baby food",510.0,10.1,57.0,27.0,"Carbs",100.0],["A1 Sauce",100.0,1.3,26.7,0.0,"Carbs",100.0],["Родна Стряхa - Цедено кисело мляко 10%",119.0,3.8,3.5,10.0,"Dairy",100.0]]`);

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
