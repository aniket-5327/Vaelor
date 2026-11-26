import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Gguni Dates Cacao sabor vainilla",542.0,7.0,44.0,37.0,"Carbs",100.0],["ggh - Tesco Finest Ecuador Dark Chocolate",591.0,6.9,34.7,44.8,"Snacks",100.0],["G,Gatorade,Pepsico - Lemon-Lime Sports Drink",23.7,0.0,6.1,0.0,"Beverages",591.0],["G,Gatorade - Orange Sports Drink",23.7,0.0,6.1,0.0,"Beverages",591.0],["G,Gatorade - Fruit Punch Sports Drink",22.5,0.0,6.1,0.0,"Beverages",710.0],["G,Gatorade - Lemon-Lime Sports Drink",22.5,0.0,6.1,0.0,"Beverages",710.0],["G,Gatorade - Cool Blue Sports Drink",23.9,0.0,6.1,0.0,"Beverages",710.0],["G,Gatorade - Black Ice Sports Drink",24.0,0.0,6.1,0.0,"Beverages",375.0],["G,Gatorade Frost,Gatorade - Glacier Cherry Sports Drink",23.9,0.0,6.1,0.0,"Beverages",710.0],["G,Gatorade - Green Apple Sports Drink",23.9,0.0,6.1,0.0,"Beverages",710.0],["Gge - Baked rice snack",511.1,6.7,66.7,24.4,"Snacks",45.0],["GG - Granola clusters, coffee flavor",410.0,11.0,71.0,11.0,"Beverages",100.0],["GG Frederiks - Hickory Smoked Turkey Breast",88.2,19.4,1.8,0.9,"Carbs",56.7],["GG - Beef Chuck Tender Steak",133.9,21.4,0.0,5.4,"Protein",112.0],["GG Sushi - Teriyaki Chicken Onigiri",181.8,8.2,29.1,2.7,"Protein",110.0],["GG - Scandinavian Fiber Crispbread",250.0,12.5,50.0,0.0,"Carbs",8.0],["Ggg - Hhbbv",130.3,7.1,9.1,7.5,"Carbs",389.0],["G&G Kombucha - Hydrate Electrolytes & Aminos",312.5,6.2,62.5,0.0,"Carbs",16.0],["Ggb",120.0,2.0,29.0,0.0,"Carbs",100.0],["GG Onigiri - BBQ Teriyaki Chicken Japanese Rice Ball",173.9,6.1,28.7,3.5,"Protein",115.0],["G&g - Rinderhackfleisch",235.0,18.0,0.1,18.0,"Carbs",100.0],["G+G Salsa Barbacoa 300ml",721.0,1.2,0.1,79.0,"Carbs",100.0],["GGN - Filetes De lubina",153.0,20.3,0.0,7.3,"Carbs",100.0],["G.g.A. - Südtiroler Speck",284.0,30.0,0.5,18.0,"Carbs",100.0],["Ggks",120.0,8.1,9.1,5.6,"Carbs",100.0]]`);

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
