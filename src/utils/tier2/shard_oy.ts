import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Oyster Flavoured Sauce",82.0,1.4,18.7,0.0,"Carbs",100.0],["Oyster Bay - Barramundi",88.5,18.6,0.0,1.3,"Carbs",113.0],["Oyster crackers",400.0,6.7,73.3,10.0,"Snacks",100.0],["Oyakata - Japanese Curly Noodles imp",219.0,8.0,28.0,9.5,"Fast Food / Rest.",100.0],["Oyster Sauce - Premium Oyster Sauce",166.0,0.0,41.0,0.0,"Carbs",100.0],["OYBURST - ICY POP CARBONATED SODA",33.8,8.5,0.3,0.0,"Beverages",355.0],["Oym - Wild Berry Protein Drink",73.0,12.0,3.9,0.3,"Protein",250.0],["Oyna Natural Foods - Lemon Zatar Yogurt",89.3,10.7,7.1,1.8,"Dairy",28.0],["Oyakata - Chicken Teriyaki Yakisoba",447.9,9.4,59.4,20.8,"Protein",96.0],["Oyakata - Yakisoba Curry",444.4,10.0,58.9,18.9,"Carbs",90.0],["O’ya hoho - Edamame",118.8,11.2,11.2,5.6,"Carbs",80.0],["Oyna - Spinach And Feta Cheese Egg Bites",131.6,14.0,4.4,6.1,"Protein",114.0],["Oyakata yakisoba",245.0,4.5,29.0,12.0,"Carbs",180.0],["OYAKATA - Ramen saveur Sauce Soja",90.0,2.0,11.0,4.1,"Fast Food / Rest.",440.0],["Oyster and spring onion stir fry sauce",58.0,0.0,11.0,0.1,"Vegetables",100.0],["Oyakata - Pas Thaï chicken Oyakata",236.0,4.6,29.0,11.0,"Protein",93.0]]`);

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
