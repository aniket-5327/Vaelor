import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["3.25% whole milk",64.0,3.2,5.2,3.2,"Dairy",100.0],["3.25 homogenized milk",64.0,3.2,4.8,3.2,"Dairy",100.0],["32 Days of choclate Hotwheels",625.0,6.2,62.5,25.0,"Carbs",100.0],["320 g - Mozza cheddar léger",266.7,26.7,3.3,20.0,"Dairy",100.0],["Სოფლის Ნობათი - Რძე 3.2%",60.0,2.9,4.7,3.2,"Carbs",100.0],["32",528.0,16.0,9.4,46.0,"Carbs",200.0],["Вкусвилл - Молоко 3.2% Безлактозное",58.8,3.0,4.5,3.2,"Carbs",100.0],["32 tranche comté spécial sandwich",410.0,26.0,0.5,34.0,"Dairy",100.0],["3, 2, 1... c’est la fête",549.0,1.0,52.0,34.0,"Carbs",100.0],["3257987491605",217.0,4.7,27.0,10.0,"Dairy",100.0]]`);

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
