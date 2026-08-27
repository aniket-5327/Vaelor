import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["Wyke - Cheddar oignons",411.0,22.8,3.1,33.9,"Carbs",20.0],["Wyke - Cheddar",416.0,25.4,0.5,34.9,"Carbs",20.0],["Wyke Farms - Cheddar aux oignons caramélisés",411.0,22.8,3.1,33.9,"Carbs",100.0],["W.Y. International Inc. - Gold-Plum, Chinkiang Vinegar",33.0,6.7,6.7,0.0,"Carbs",15.0],["Wyler's instant bouillon beef cubes",0.0,0.0,0.0,0.0,"Protein",245.0],["Wyler’s - Italian Ices",100.0,0.0,25.3,0.0,"Carbs",170.0],["Wyler's Mrs. Grass - Noodle Soup",333.3,13.3,60.0,3.3,"Fast Food / Rest.",15.0],["Wyman's - Triple Berry",57.1,0.7,13.6,0.4,"Beverages",140.0],["Wyman's - Mango Berry",50.0,0.7,12.9,0.0,"Beverages",140.0],["Wyman's - Wild Blueberries",57.1,0.7,12.9,0.0,"Beverages",140.0],["Wyman's - Red Raspberries",50.0,1.4,12.1,0.7,"Carbs",140.0],["Wyman's - Strawberries",35.7,0.7,9.3,0.0,"Beverages",140.0],["Wyman's - Mixed Berry",50.0,0.7,11.4,0.4,"Beverages",140.0],["Wyman's - Cherry Berry & Kale",42.9,0.7,10.7,0.0,"Beverages",140.0],["Wyman's - Banana Berry",57.1,0.7,14.3,0.0,"Beverages",140.0],["Wyman’s - tropical berry and coconut fruit mic",71.4,0.7,12.1,2.5,"Fruits",100.0],["Wyman's - Sliced Strawberries",35.7,0.7,9.3,0.0,"Beverages",140.0],["Wyman's - Protein Blend Banana Peanut Butter",242.9,8.6,31.4,7.9,"Protein",140.0],["Wyman's - Protein Blend Wild Blueberry Crumble",466.7,7.1,31.4,5.0,"Protein",140.0],["Wyman's - protein blend",178.6,7.1,26.4,4.3,"Protein",140.0],["Wyman's - Protein Blend Strawberry Banana",235.7,7.9,27.9,4.3,"Protein",140.0],["Wyman's - Fruit & Peanut Butter Poppers",368.4,15.8,42.1,15.8,"Dairy",38.0],["Wyke Farms - Cheddar mature",410.0,25.0,0.1,34.4,"Dairy",100.0],["Wynn Dixie - 9 Grain Sandwich Loaf",110.0,4.0,19.0,2.5,"Fast Food / Rest.",43.0],["wyldsson - vegan protein",367.0,57.0,14.9,5.9,"Protein",100.0],["Wycisk",39.0,0.2,9.1,0.1,"Carbs",400.0],["Wyld - Blueberry Pomegranate Sparkling Water With CBD and CBN",2.8,0.0,0.6,0.0,"Beverages",355.0],["Wyländer Rauchfleisch Spezialitäten",303.0,28.0,1.0,21.0,"Carbs",100.0],["Wyländer Rauchmöckli",218.0,31.0,1.0,10.0,"Carbs",100.0],["Wyländer Landrauchschinken",228.0,29.0,1.0,12.0,"Carbs",100.0],["Wyländee anschnitte",218.0,31.0,1.0,10.0,"Carbs",100.0],["Wyländer Bauernschinken",172.0,20.0,0.6,10.0,"Carbs",100.0],["Wyländer Buurespeck",465.0,23.0,1.0,41.0,"Carbs",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
