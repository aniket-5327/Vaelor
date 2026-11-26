import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["F&N - Full Cream Condensed Milk",324.0,7.0,56.0,8.0,"Dairy",20.0],["FN forbis nutrition - Whey gourmet",387.5,57.5,30.0,6.2,"Protein",40.0],["FN Forbis - Whey Gourmet Cookies and Cream",387.5,57.5,30.0,6.2,"Protein",40.0],["FNL - Vegan Protein powder capuccino flavor",410.0,79.3,1.3,8.7,"Protein",30.0],["FNL Sport Nutrition - WHEY PROTEIN WOMAN",375.0,79.0,0.2,5.0,"Protein",9.0],["Füngers Feinkost GmbH & Co. KG - Budapester Salat mit Gurken und Paprika",238.0,4.4,6.0,21.3,"Vegetables",100.0],["Füngers Feinkost, Penny, Penny Ready - Herzhafter Budapester Salat",211.0,4.6,5.8,18.6,"Carbs",100.0],["Füngers Feinkost, Penny Ready - Krautsalat mit Sahne, Paprika und Ananas",202.0,1.0,13.0,16.0,"Snacks",100.0]]`);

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
