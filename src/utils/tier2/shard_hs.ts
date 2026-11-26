import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["H&S Bakery Inc. - Marble Rye",281.0,9.4,56.2,3.1,"Beverages",32.0],["H&S Bakery Inc. - Italian rolls",303.0,9.1,57.6,3.8,"Beverages",66.0],["H&s bakery, harvest pride, texas toast bread",289.0,7.9,55.3,4.0,"Beverages",38.0],["H & S Bakery - Bagels",263.0,9.5,54.7,1.6,"Beverages",95.0],["H&S Bakery Inc. - Harvest pride, sourdough",271.0,10.4,54.2,2.1,"Beverages",48.0],["H&S Bakery Inc. - Harvest pride, 100% whole wheat rolls",234.0,12.8,46.8,3.2,"Beverages",47.0],["H & S Bakery Inc. - Crispy Bagel Co, Gourmet Deli Bagels",295.0,9.5,54.7,4.2,"Beverages",95.0],["H&S Bakery - French Baguettes",228.0,8.8,45.6,0.9,"Beverages",57.0],["HSN - Peanut Butter",569.0,29.6,11.6,46.0,"Dairy",100.0],["HSN protein bar",492.0,22.0,39.0,27.0,"Protein",100.0],["HSN - Duo sticks",540.0,17.0,41.0,32.0,"Carbs",100.0],["H&S - Feige Zimt Tee",2.0,0.0,0.6,0.0,"Carbs",200.0],["H&S, Häußler & Sauter - Baby- und Kindertee Feines Bauchgefühl",2.0,0.1,0.6,0.1,"Beverages",200.0],["Hsn - Whey protein concentrate",370.0,80.0,5.1,3.3,"Protein",30.0],["H-Schlagsahne",292.0,2.4,3.2,30.0,"Carbs",100.0],["H-Schlagsahne Laktosefrei",292.0,2.3,3.2,30.0,"Carbs",100.0]]`);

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
