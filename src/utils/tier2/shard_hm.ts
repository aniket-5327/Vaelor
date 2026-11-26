import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Hmarket - Bœuf sans os",132.0,21.6,0.2,4.9,"Carbs",100.0],["Hmart Thin Sliced Top Blade Beef",246.0,21.0,0.0,17.0,"Protein",100.0],["H-Mart Deep Fried Sweet Half Dried Pollack",300.0,20.0,36.7,8.3,"Snacks",60.0,60.0],["H mart - Beef Kim bab",195.0,10.5,22.0,7.5,"Protein",200.0],["Hmart - Sukiyaki Beef Ribeye",248.1,18.8,0.0,18.8,"Protein",85.0],["H-Mart Stir Fried Vermicelli And Vegetable Noodles",120.0,2.7,18.7,4.7,"Fast Food / Rest.",150.0],["Hmart - Fish Cake Kimbap",156.9,2.4,28.2,3.1,"Protein",255.0],["Hms passion",252.0,14.0,4.0,20.0,"Carbs",100.0],["H market - Cumin kaas",345.0,23.0,20.2,28.0,"Carbs",200.0],["HMR Entree - Beef Stroganoff",110.1,8.4,9.7,3.5,"Protein",255.0],["HMR - 70 Plus Vanilla Shake And Pudding Mix",379.3,51.7,31.0,3.4,"Beverages",29.0],["HMR - 70 Plus Chocolate Shake And Pudding Mix",366.7,50.0,33.3,3.3,"Beverages",30.0],["H-maet - Korean BBQ Sauce For Pork Bulgogi",150.0,2.0,33.0,1.0,"Protein",100.0],["H Mart - Homestyle kimbap",159.0,5.5,26.0,3.3,"Carbs",275.0],["Hmart - Roasted Seaweed",500.0,20.0,40.0,30.0,"Carbs",5.0],["H Mart - Korean Kimbap Vegetable",170.0,5.0,33.0,2.0,"Vegetables",220.0],["HMA - Lean Ground Chicken",140.0,18.0,0.0,8.0,"Protein",100.0],["H Market - Figues sèche",269.0,3.7,57.2,0.8,"Beverages",25.0],["H mart - Soybeans",440.0,38.0,34.0,16.0,"Carbs",50.0],["H&M dumpling - Lamb And Carrot Dumpling",166.7,10.0,26.7,3.9,"Protein",90.0],["H & M Dumpling - Boulette de chou et porc",177.8,8.9,25.6,5.6,"Carbs",100.0],["H & M Food Inc - Chice, Vermicelli & Egg Dumplings",190.0,7.0,37.0,2.0,"Protein",100.0],["H&M Dumplings - Chicken & Corn Dumplings",181.8,8.0,21.6,8.0,"Protein",88.0],["H&M Dumplings - Beef And Daikon Dumplings",188.2,9.4,25.9,5.9,"Protein",85.0],["Hüma - Chia energy gel",256.4,2.6,56.4,1.3,"Carbs",39.0],["H-MILCH",64.0,3.5,4.7,3.5,"Dairy",100.0],["HMF Food, Naturgut, Penny - Bio-Haferriegel - Schoko",407.0,8.4,61.9,12.7,"Snacks",35.0],["HMF Food, Penny, Penny Ready - Sushi XL - Himari",162.0,4.4,26.0,4.1,"Carbs",100.0],["Hé maté Digestion",4.0,0.0,0.2,0.9,"Carbs",100.0],["H. Moinet - Pates de fruits d’Auvergne",338.0,0.4,83.5,0.1,"Beverages",100.0],["H. Moinet - Pâtes de fruits d'Auvergne",338.0,0.4,83.5,0.1,"Beverages",100.0],["H. Moinet - boite confiseries (pâtes de fruits)",346.0,0.5,86.0,0.5,"Beverages",100.0]]`);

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
