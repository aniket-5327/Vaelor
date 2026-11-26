import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Xocolata de garrofa",480.0,4.3,43.8,35.0,"Carbs",100.0],["Xocolata a la pedra",515.0,5.6,57.0,29.0,"Carbs",100.0],["XOX - Party Cocktail Mix",376.6,8.2,61.9,9.4,"Carbs",100.0],["XO Sauce - T&T Supermarket",666.7,6.7,13.3,66.7,"Carbs",15.0],["Xochitl Tortilla Chips - Cholula Hot Sauce",493.8,7.1,70.5,21.2,"Snacks",28.3],["Xochitl - Cholula Hot Sauce Tortilla Chips",535.7,7.1,60.7,28.6,"Snacks",28.0],["Xochitl - Organic White Corn Tortilla Chips",500.0,7.1,64.3,25.0,"Snacks",28.0],["Xochitl - Chips",493.8,7.1,63.5,24.7,"Snacks",28.3],["XOCHITL - Tortilla Chips Spicy Lime",500.0,7.1,67.9,21.4,"Snacks",28.0],["Xochitl - Sea Salt Tortilla Chips",535.7,7.1,64.3,25.0,"Snacks",28.0],["Xochitl - Tortilla Chips No Salt",500.0,7.1,67.9,25.0,"Snacks",28.0],["XOCHITL - Tortilla Chips The Dipper",500.0,7.1,64.3,25.0,"Snacks",28.0],["XOX - Erdnüsse geröstet ohne Salz",624.0,29.0,5.3,52.0,"Carbs",100.0],["Xocolatl - Drinking Chocolate",500.0,7.1,60.7,28.6,"Beverages",28.0],["Xocolatl - Trail mix",550.0,12.5,35.0,42.5,"Carbs",40.0],["Xochitl - The Dipper Tortilla Chips",535.7,7.1,64.3,28.6,"Snacks",28.0],["Xochitl (So' Cheel) Inc., Xochitl - Picositos con Limon Corn Tortilla Chips",500.0,7.1,64.3,25.0,"Snacks",28.0],["Xochitl - Tortilla Chips Sea Salt",535.7,7.1,64.3,25.0,"Snacks",28.0],["XO Baking Co. - Double Chocolate Peppermint Gourmet Cookie Mix",381.0,4.8,85.7,4.8,"Snacks",100.0],["XO Baking Co. - Coffee Cake Mix",233.3,0.3,56.7,0.0,"Beverages",60.0],["Xo baking pancake and waffle gourmet mix",368.4,2.6,86.8,0.0,"Carbs",100.0],["XO Baking Co. - Chocolate Cupcake & Muffin Mix",357.1,3.6,85.7,0.0,"Snacks",28.0],["Xochi Prebiotic Agave Soda - Tropical Maracuya",14.1,0.0,4.8,0.0,"Beverages",355.0],["Xochi - Hibiscus Berry Prebiotic Agave Soda",14.1,0.0,3.9,0.0,"Beverages",355.0],["XOX - Erdnüsse",624.0,29.0,5.3,52.0,"Beverages",100.0],["xoriço gla lon",550.0,24.0,1.0,50.0,"Carbs",100.0],["Xoriço engreix talls",493.5,24.0,1.3,43.6,"Carbs",100.0],["Xolis Saucisson Sec",419.0,26.9,1.2,34.1,"Carbs",100.0],["Xoriço Ibèric",469.0,27.5,0.9,39.5,"Carbs",100.0],["Xox Gebäck GmbH - Bravo Tortillas nacho cheese",472.0,7.9,59.3,21.4,"Dairy",100.0],["Xox - Crunchy pretzels",473.0,8.4,64.0,21.0,"Carbs",100.0]]`);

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
