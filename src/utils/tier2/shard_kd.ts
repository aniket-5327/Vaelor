import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["KD Original",379.3,10.3,69.0,6.9,"Carbs",100.0],["KD - Macaroni Cheddar épicée",365.4,13.5,76.3,3.8,"Carbs",100.0],["KD - Shaker Original",416.7,16.7,66.7,8.3,"Dairy",28.3],["KD Flavour boost",416.7,5.0,83.3,8.3,"Carbs",100.0],["KD Original - Kraft Dinner original",423.5,12.9,71.8,2.9,"Dairy",85.0],["KD - Macaroni and Cheese",364.7,12.9,71.8,2.9,"Dairy",85.0],["KD - THREE CHEESE",364.7,11.0,60.0,2.5,"Dairy",85.0],["KD - Four Cheese",167.6,7.4,16.8,7.9,"Dairy",340.0],["KD Deluxe - Chicken Alfredo",173.5,9.4,16.5,7.9,"Protein",340.0],["KD Deluxe - MAC & CHEESE KIT WITH TOPPINGS",325.8,12.9,44.4,10.1,"Dairy",178.0],["Kd - Cheesy roasted garlic, KD deluxe",323.4,12.6,41.3,11.4,"Carbs",167.0],["Ködelfein - Kaspress",207.1,11.5,14.1,11.6,"Carbs",100.0],["KDV - Бабкины семечки",581.0,24.0,8.5,49.0,"Carbs",100.0],["Kd castanha",125.0,3.4,10.0,8.5,"Carbs",27.0],["Kd - Buffalo épicé",379.3,10.3,69.0,6.9,"Carbs",58.0],["KD - Macaroni Kraft Dinner (original)",379.3,12.1,69.0,6.9,"Carbs",58.0],["KD Sushi - Spicy Tuna Sushi Roll",154.9,7.0,20.2,4.7,"Protein",213.0],["KD Original Plant Based Macaroni Pasta and Sauce",364.7,11.8,68.8,5.3,"Dairy",170.0],["KD White Cheddar Flavour Shell Pasta and Sauce",358.8,11.8,68.2,5.3,"Carbs",170.0],["KD - 3 Cheese Macaroni",396.6,10.3,65.5,10.3,"Dairy",58.0],["Kød og melboller",199.0,7.5,15.0,12.0,"Carbs",100.0],["Kėdainių konservai - Rytietiškas plovas",189.0,5.5,18.0,11.0,"Carbs",240.0],["KDV - Djazzy",480.0,5.5,66.0,22.0,"Carbs",18.0]]`);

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
