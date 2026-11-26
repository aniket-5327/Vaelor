import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["CybaraDetox",391.0,0.2,98.0,0.0,"Carbs",100.0],["Cyril Pinabel - Pain au levain demi-complet",225.0,6.8,49.1,1.3,"Beverages",100.0],["Cybergenics - Creatine Monohydrate",0.0,0.0,0.0,0.0,"Carbs",6.1],["CYPRESS GROVE - FRESH GOAT MILK CHEESE",282.2,14.1,3.5,21.2,"Dairy",28.3],["Cybros Inc. - Angelic Bakehouse, Sprouted Seven-Grain Bread",214.0,10.7,39.3,0.0,"Beverages",28.0],["Cypressa Hand Picked Whole Kalamata Olives",240.0,1.3,0.2,25.3,"Beverages",100.0],["Cypressa - Stuffed vine leaves",162.0,2.1,14.9,10.0,"Beverages",100.0],["Cyrches - Bouillon déshydraté sans poulet",333.3,5.0,83.3,1.7,"Carbs",6.0],["Cyrches - 11 Vegetables dehydrated bouillon",357.1,2.9,85.7,1.4,"Vegetables",7.0],["Cyrches - Mélange à Soupe (bouillon De Légumes)",357.1,2.9,85.7,1.4,"Carbs",7.0],["cyrches - Bouillon déshydraté sans boeuf",375.0,3.8,75.0,1.2,"Carbs",100.0],["Cyclone",87.5,0.0,20.0,0.0,"Carbs",100.0],["Cyrus O’Leary’s Pie Co. - Chocolate Cream Pie",269.2,3.1,30.0,15.4,"Dairy",130.0],["Cyrus O’Leary’s - Coconut cream pie",257.6,3.0,31.8,13.6,"Dairy",198.0],["Cyrus O'Leary's - Strawberry Shortcake Cream Pie",237.4,2.5,33.3,11.1,"Dairy",198.0],["Cypress Grove - Midnight Moon",466.7,30.0,0.0,40.0,"Carbs",30.0,30.0],["Cyto greens",83.3,10.0,0.0,0.0,"Carbs",100.0],["Cytogreens",337.1,33.7,33.7,0.0,"Carbs",100.0],["Cy Choclates - Caramel Corn",428.6,3.6,82.1,12.5,"Carbs",28.0],["Cymbiotika - Magnésium Complex",350.0,0.0,60.0,10.0,"Carbs",10.0],["Cymbiotika - Liposomal Brain Complex - Vanilla Cinnamon",400.0,0.0,60.0,10.0,"Carbs",5.0],["Cymbiotika - Brain Complex",400.0,0.0,60.0,10.0,"Carbs",5.0],["Cymbiotika - Glutathione",400.0,0.0,80.0,0.0,"Carbs",5.0],["Cymbiotika",300.0,0.0,60.0,0.0,"Carbs",5.0],["Cymbiotika - Liposomal NAD+",300.0,0.0,60.0,0.0,"Carbs",10.0],["Cymbiotika - NAD+",300.0,0.0,60.0,0.0,"Carbs",10.0],["Cymbiotika - Golden mind vanilla chai",300.0,0.0,60.0,0.0,"Carbs",5.0],["CY Enterprises - Dried Watermelon",350.0,2.5,85.0,0.0,"Beverages",40.0],["Cycling Frog Cannabis Company - Wild Cherry THC Seltzer",14.1,0.0,2.8,0.0,"Carbs",71.0],["Cycling Frog - Black Currant THC Seltzer",16.9,0.0,3.9,0.0,"Carbs",178.0],["Cycling Frog - Ruby Grapefruit THC seltzer",14.0,0.0,2.8,0.0,"Fruits",178.0],["Cybele's Free to Eat - Oatmeal Raisin Cookies",392.9,3.6,71.4,14.3,"Snacks",28.0],["Cybele's Free to Eat - Confetti Superb Cookies",428.6,0.0,64.3,21.4,"Snacks",28.0],["Cyber Punk Lemonade",0.0,0.0,0.2,0.0,"Carbs",100.0],["Cynara - Artichoke Delights, In Water",33.3,1.7,5.0,0.0,"Beverages",100.0],["Cyril Lignac - Chocolat noir amandes caramelisées",549.0,9.0,39.0,37.0,"Carbs",100.0],["Cyril",21.0,0.5,4.9,0.5,"Carbs",100.0],["Cypriot - Pita",265.5,9.7,56.2,0.3,"Carbs",29.0],["Cyclamen - Comté",412.0,27.0,0.5,34.0,"Dairy",100.0],["CYLINDRE D’ANANAS",42.4,0.7,9.0,0.5,"Beverages",100.0],["Cynoglosses SPP - Filet de Sole Tropicale",77.0,17.0,0.5,0.8,"Protein",100.0]]`);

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
