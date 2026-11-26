import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["J & J - Original Iced Cappuccino",100.0,0.9,10.5,1.4,"Carbs",325.3],["JJ's Bakery - BLACKBERRY PIE",354.0,2.7,54.0,15.0,"Snacks",100.0],["JJ's Bakery - Mini Carry Pies",368.4,3.5,56.1,15.8,"Snacks",57.0],["J. James - Cooked Chicken",10.9,2.2,0.1,0.2,"Protein",1100.0],["J.James - british breaded chicken goujons",304.0,14.0,21.4,17.4,"Protein",100.0],["J. James & Family - White fish fillets",82.9,18.9,0.7,0.0,"Protein",70.0],["J.James - 10 mixed size eggs",143.0,14.1,0.5,9.6,"Protein",80.0],["J. James - Tikka chicken",106.0,20.2,1.6,1.8,"Protein",80.0],["J.James - Bacon",294.0,24.7,0.5,21.5,"Protein",100.0],["J.J. Cassone Bakery Inc. - Enriched 12 club rolls",256.0,9.3,51.2,2.3,"Beverages",43.0],["J.J. Cassone - Portuguese Bread",257.1,8.6,51.4,0.0,"Beverages",35.0],["J.J. Cassone Bakery Inc. - J.J. Cassone, Italian Bread",281.0,8.8,54.4,2.6,"Beverages",57.0],["J.J. Cassone Bakery Inc. - 8 Sliced Sandwich Rolls",268.0,9.9,53.5,2.1,"Beverages",71.0],["J.J. Cassone Bakery Inc. - Enriched 12 Vienna Rolls",288.0,9.6,55.8,2.9,"Beverages",52.0],["J.J. Cassone Bakery Inc. - J.J. Cassone, Hamburger Buns",263.0,8.8,49.1,3.5,"Beverages",57.0],["J&J Snack Foods Corp - Cherry real italian ice, cherry",56.0,0.0,14.7,0.0,"Snacks",170.1],["J & J Snack Foods - Soft Pretzels",246.6,8.2,50.7,0.7,"Beverages",73.0],["J&J Snack Foods - Cherry Icee",67.4,0.0,16.9,0.0,"Snacks",89.0],["JJB - White Sausage",235.0,10.0,3.0,20.0,"Carbs",100.0],["J James & Family - British Breaded Chicken Goujons",359.0,16.5,25.3,20.5,"Protein",100.0],["JJ Wilk - Pierogies",181.8,5.0,32.2,4.1,"Carbs",121.0,30.2],["Jj wilk - Pierogies potato & onion",210.0,5.0,43.0,4.0,"Vegetables",100.0],["J & J Tortilla Co - Large Whole Wheat Tortillas",265.8,8.9,49.4,4.4,"Carbs",79.0],["J & J Tortilla Co. - Tallow Unbleached Flour White Tortillas",277.8,8.3,52.8,4.2,"Fats & Nuts",36.0],["J&J Tortilla - White Tortilla",265.8,7.6,49.4,4.4,"Carbs",79.0],["J&J - Cranberry & Pistachio Nougat",356.1,3.0,66.5,7.5,"Fruits",20.0],["JJB Baldyga - Kielbasa Z Serem (sausages With Cheese)",265.0,13.0,1.0,23.0,"Dairy",100.0],["J.J.DARBOVEN - Thé citron",389.0,0.3,94.7,0.1,"Beverages",100.0],["J. J. Darboven - Préparation pour boisson instantanée au thé aromatisée aux fruits des bois",387.0,0.1,93.7,0.0,"Fruits",100.0]]`);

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
