import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["QT Kitchens - Southwest Quesadilla",290.8,14.9,22.3,15.6,"Carbs",282.0],["QT - Taqueria Crujido Spicy Ranch",500.0,7.1,53.6,28.6,"Carbs",28.0],["QT Electrolyte Beverage - Premium Hydration",20.0,0.0,4.8,0.0,"Beverages",650.0],["QT Flaming Hot Fries",571.0,7.1,53.6,39.3,"Fast Food / Rest.",100.0],["QT - Hot & Spicy Chicken Sandwich with Cheese",277.2,15.8,27.2,11.9,"Protein",186.0],["QT - Sour Gummy Worms",366.7,3.3,90.0,0.0,"Carbs",30.0,6.0],["Qt - Peach Rings",100.0,1.1,24.4,0.0,"Carbs",90.0],["QT - Cosmic Gummy Rings",366.7,3.3,86.7,0.0,"Carbs",30.0,3.0],["QT - Chamoy Gummy Bears",333.3,6.7,83.3,0.0,"Carbs",30.0,3.8],["QT - SAUSAGE/BACON BREAKFAST PIZZA",257.6,11.1,24.2,13.1,"Fast Food / Rest.",198.0],["QT Turkey & Swiss Sub On white- Whole",203.2,13.5,20.6,7.1,"Carbs",310.0],["QT - Turkey & Swiss Wrap",175.7,12.3,21.0,5.4,"Fast Food / Rest.",276.0],["QT - 3 Piece Chicken Tenders",270.7,18.0,18.8,13.5,"Protein",133.0],["QT - Southwest Chicken Wrap",222.9,14.3,20.1,9.6,"Protein",314.0],["QT - Sausage egg & cheese croissant",307.3,9.4,14.6,24.0,"Protein",192.0],["QT - DONUT HOLES Strawberry",404.4,5.1,40.4,21.3,"Fruits",136.0],["Qt - CHICKEN TACO",208.1,13.4,22.8,6.7,"Protein",149.0],["QT - Dill & Garlic Flavored Pickles",17.9,0.0,3.6,0.0,"Carbs",28.0],["Qtela tempe rumput laut",600.0,25.0,30.0,40.0,"Carbs",20.0],["QT - Cheese and jalepeno sausage roll",307.7,10.9,21.2,19.9,"Dairy",156.0],["Qt - Pineapple",52.6,0.5,14.7,0.0,"Fruits",190.0],["Q-Tasty - Pork & Vegetable Dumplings",164.6,8.9,25.3,2.5,"Protein",79.0,19.8],["QT - Cheese & Jalapeño Sausage Roll",307.7,10.9,20.5,19.9,"Dairy",100.0],["Qt - Fruit cheese and almond tray",320.0,9.0,27.0,21.0,"Dairy",162.0],["QTN - Metapure",371.0,91.1,2.4,1.0,"Carbs",100.0]]`);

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
