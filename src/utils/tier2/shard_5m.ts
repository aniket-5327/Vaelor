import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["5 Milk Chocolate Cookies",478.0,4.6,66.8,21.2,"Dairy",100.0],["5 mushroom hot chocolate mix",350.0,20.0,60.0,10.0,"Snacks",100.0],["5-Minute Gourmet - Shrimp Stir-fry Noodles",155.9,6.2,20.0,6.2,"Protein",340.0],["5-Minute Gourmet - Chicken Tikka Masala With Basmati Rice",117.6,5.9,11.8,5.3,"Protein",340.0],["5 Minute Gourmet - Wild Halibut With Three Mushroom Risotto",173.5,5.3,12.6,11.5,"Fats & Nuts",340.0],["5 merguez",252.0,21.0,2.3,17.0,"Carbs",100.0]]`);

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
