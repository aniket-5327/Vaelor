import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["C&C cotton candy",330.0,0.0,92.0,0.0,"Snacks",100.0],["Ccann - Pockets",233.3,8.3,28.3,9.4,"Carbs",180.0],["CC Bakery - Coffee Swiss Roll",256.0,7.0,25.0,13.0,"Beverages",100.0],["CCF Shagima Soft Flour Cale (rosine)",510.0,7.0,57.0,28.0,"Carbs",100.0],["Cc Kitchens - Tuna salad on croissant",235.0,10.7,16.6,13.9,"Protein",100.0],["CCGL - CREME DE LEITE 17% UHT",186.7,3.3,4.7,17.3,"Dairy",15.0],["Cécémel less sugar",50.0,3.4,5.2,1.6,"Dairy",100.0],["Cc kro",131.0,7.3,18.5,2.9,"Carbs",100.0],["Cc Mat - Gorgonzola",319.0,19.0,0.0,27.0,"Carbs",100.0],["CC Mat - Entrecôte",201.0,21.0,0.0,13.0,"Carbs",100.0],["Cóctel Ensaladas",495.0,15.4,37.3,30.4,"Vegetables",100.0],["C CURVAD MANTEQUILLA",422.0,8.6,41.0,24.0,"Carbs",100.0],["Còctel de pipes pelades crues de girasol i carbassa",591.0,28.0,17.0,45.0,"Carbs",100.0],["Còctel energetic Barreja de fruita seca crua i dessecada",521.0,9.6,40.0,37.0,"Fruits",100.0],["Còctel dietètic",524.0,11.0,31.0,38.0,"Carbs",100.0],["Cchorizo de herradura picante",457.0,30.6,0.5,36.9,"Carbs",100.0],["Ccw06",109.0,6.6,14.3,2.6,"Carbs",100.0]]`);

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
