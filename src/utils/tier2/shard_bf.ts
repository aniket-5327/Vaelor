import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["BFit - Proteína Aislada Suero Leche Vainilla",362.9,85.7,4.3,1.1,"Carbs",35.0],["BF Bread Factory - Ciabatta Rolls",297.6,9.5,52.4,4.8,"Beverages",42.0],["Bfit - Chocolate Protein Drink",43.5,7.4,2.0,1.0,"Protein",460.0],["B Fit - Chocolate Protein Shake",43.5,7.4,2.0,1.0,"Protein",460.0],["B Fit - Bfit",65.2,7.6,7.0,1.0,"Carbs",460.0],["Büffel salami schiacciata",366.0,27.5,3.3,26.7,"Carbs",90.0],["Bfree - Wholegrain Sourdough Loaf",270.0,5.2,43.0,7.7,"Carbs",100.0],["Bífidus Probióticos 0%",41.0,4.6,5.5,0.1,"Carbs",100.0],["BFF - Jerky Plant Based Protein Chipotle",328.6,20.0,57.1,5.7,"Protein",35.0],["BFF Jerky",300.0,20.0,57.1,5.7,"Carbs",100.0],["BFF Foods Canada - BFF Jerky - Plant Based Protein Teriyaki",371.4,20.0,57.1,5.7,"Protein",35.0],["Bfit - Vanilla Protein Shake",65.2,7.4,6.7,1.1,"Protein",460.0],["BFit - Chocolate Protein Milkshake",65.2,7.4,7.0,1.0,"Protein",460.0],["BFree - Sweet potato tortillas",190.5,2.4,50.0,2.4,"Snacks",42.0],["BFree tortillas",220.0,28.6,21.4,7.1,"Beverages",42.0],["Bfree - Pita Breads",236.4,3.6,54.5,1.8,"Beverages",55.0],["B Free - High Protein Carb Savvy Wraps",238.1,28.9,21.1,7.9,"Protein",38.0],["BFree - Gluten Free Stone Baked Naan",283.3,3.3,55.0,5.8,"Carbs",60.0],["BFree - Gluten Free Cinnamon Raisin Bagels",287.5,5.0,57.5,4.4,"Beverages",80.0],["BFree - GF Rustic Oat Loaf",288.5,5.7,40.0,5.7,"Beverages",70.0],["BFree - Tortilla Protéines",238.1,26.2,19.0,7.1,"Carbs",42.0],["BFree - Homestyle Sandwich White Sourdough Loaf",227.3,3.0,45.5,3.8,"Beverages",66.0],["BFree - High Protein Carb Savvy Wraps",214.3,26.2,21.4,6.0,"Protein",42.0],["BFree - Gluten Free Soft Original Wraps",214.3,14.3,38.1,6.0,"Beverages",42.0],["B Free - Wraps Proteína",212.0,28.0,16.0,4.0,"Protein",100.0],["B Free - White Sourdough Bread (Gluten Free)",227.3,3.0,45.5,3.8,"Carbs",66.0],["BFree - Gluten Free Bread",227.3,3.0,45.5,3.8,"Carbs",66.0],["bfruitful - All Natural Freeze Dried APPLES",375.0,0.0,93.8,0.0,"Fruits",100.0],["Bfree - Soft white sandwich loaf",196.0,6.5,34.8,1.1,"Beverages",46.0],["Bfree - Be wheat & gluten free",166.2,1.1,37.7,1.1,"Beverages",80.0],["Bfree - Brown Seeded Sandwich Loaf",272.7,4.5,45.5,9.1,"Beverages",44.0],["BFree - Stone Baked Pita Breads",236.4,3.6,54.5,1.8,"Beverages",55.0],["BFree - White Demi Baguettes",281.8,4.5,56.4,2.7,"Carbs",100.0],["Bfree - Wholegrain Pita Breads",236.4,5.5,54.5,2.7,"Beverages",55.0],["Bfree Burger Buns",214.3,1.4,38.6,5.0,"Beverages",100.0],["B-food May 68",99.0,3.1,5.5,7.2,"Carbs",100.0],["Búfalo,Herdez - Aceitunas deshuesadas Búfalo",163.3,1.0,0.0,17.7,"Protein",100.0],["B+F Bakery & Food, Sans marque - Cheesecake",209.0,7.2,30.5,6.2,"Dairy",100.0],["Bfast bowl kiwi",120.0,3.2,12.0,6.5,"Dairy",100.0],["Bfeast bowling ananas",123.0,12.0,12.0,6.7,"Carbs",227.0],["B+F Bakery & Food, Bäckerkrönung, Penny - Blechkuchen - Bienenstich",225.0,5.0,33.8,7.7,"Snacks",100.0],["Bífidus",78.0,3.8,8.5,2.8,"Carbs",100.0],["BF - melange aperitif",382.0,5.6,60.0,12.0,"Carbs",100.0]]`);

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
