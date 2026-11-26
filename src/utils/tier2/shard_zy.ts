import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Zymil latte e caffè",51.0,3.3,7.3,1.0,"Carbs",100.0],["ZYN - Turmeric Wellness Immunity Boost Rapid Recovery - Mango Lychee Flavor",4.2,0.0,0.8,0.0,"Fruits",355.0],["Öz Yufka - Tahinli Katmer",388.0,10.7,50.0,16.4,"Carbs",110.0],["Zymil - Yogurt Zero Grassi Bianco Naturale",37.0,4.6,4.3,0.1,"Dairy",100.0]]`);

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
