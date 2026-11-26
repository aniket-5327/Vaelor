import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["55PROTEINBAR",438.0,44.0,32.0,8.8,"Protein",100.0],["555 sardines",160.9,10.7,3.6,3.6,"Carbs",56.0],["555 - Spanish Style Sardines",103.5,12.5,4.0,17.9,"Protein",56.0],["555 - Fried Sardines Hot and Spicy",178.6,10.7,7.1,12.5,"Carbs",100.0],["555 - Fried Sardines Tausi",160.7,17.9,12.5,5.4,"Carbs",56.0],["555 - FRIED SARDINES Bistek",120.0,8.9,12.5,3.6,"Protein",56.0],["555 - Tuna Adobo",250.0,25.0,3.6,14.3,"Protein",56.0],["555 tuna afritada 155g",107.1,8.9,7.1,5.4,"Protein",56.0],["555 tuna spicy caldereta 155g",105.9,9.4,11.8,2.4,"Protein",85.0],["555 - Tuna Mechado",107.1,7.1,10.7,2.7,"Protein",56.0],["555 tuna (h) 155g",117.6,7.1,4.7,8.2,"Protein",85.0],["555 TUNA Spicy BICOL Express",117.6,8.2,7.1,5.9,"Protein",85.0],["555 tuna",75.0,10.7,5.4,1.2,"Protein",56.0],["555 - Sardines in Tomato Sauce",69.1,7.3,3.6,1.8,"Vegetables",55.0],["5+5 Croissant Pain Chocolat",422.0,8.6,45.0,22.0,"Carbs",100.0],["550g - Pain de mie",278.0,9.0,45.0,6.0,"Beverages",100.0],["55% de foie gras",365.0,9.2,4.7,34.0,"Carbs",100.0]]`);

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
