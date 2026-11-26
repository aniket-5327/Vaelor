import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Csipós - Paprika Süß",129.8,21.1,0.5,4.8,"Carbs",171.0],["Csm Bakery Products Na Inc. - Sliced Loaf Cake",377.8,4.4,51.1,17.8,"Carbs",45.0],["CS Beef Packers - Ground Beef 93% Lean 7% Fat",141.6,19.5,0.0,7.1,"Protein",113.0],["César",366.7,1.7,3.3,40.0,"Carbs",100.0],["CS Onion Rings 18 X",570.0,6.0,72.0,20.0,"Vegetables",100.0],["César Moroni - Chrorizo",498.0,18.0,3.0,46.0,"Carbs",100.0],["César salade leclerc",181.0,7.3,15.0,9.8,"Vegetables",100.0],["César Nieto - Lomo de bellota",243.0,37.4,0.5,10.1,"Protein",100.0],["CS Candies Supplier - Wafer XL",551.0,3.4,61.0,32.6,"Carbs",22.0],["C.S.L. bagel - Original Montreal bagels",300.0,10.0,52.5,5.6,"Beverages",80.0],["Cáscara Foods - Azana",196.0,2.3,42.3,2.2,"Carbs",12.8],["Cáscara Foods - Proteína Lean Active",355.0,67.8,15.0,5.0,"Carbs",30.0],["Cáscara Foods - YUNO Morning Shake",332.0,21.0,42.0,8.0,"Beverages",60.0],["Cáscara Foods - Granola",355.0,10.8,38.3,11.2,"Beverages",30.0],["CSE - Clear Protein Soda",16.9,2.8,1.4,0.0,"Protein",355.0],["Császárszalonna",299.0,13.0,1.0,27.0,"Carbs",100.0],["C - Senf delicates",108.0,4.7,7.4,5.5,"Carbs",12.0],["Csemege cékla",54.0,1.0,11.4,0.5,"Carbs",100.0],["César MORONI chorizo",270.0,25.0,4.6,17.0,"Carbs",100.0],["Cæsar salat",177.0,9.0,12.0,10.0,"Carbs",300.0],["Csavart gyökér",220.0,9.3,39.0,2.5,"Carbs",60.0],["Csiga 8 tojásos száraz tészta",365.0,13.0,69.0,3.5,"Carbs",10.0],["Csña de lomo",298.4,39.1,0.7,15.5,"Carbs",100.0],["CSUILLES SAINT-JACQUES",110.0,7.2,5.0,6.7,"Carbs",100.0],["CSM France - les Brownies Comme au Brooklyn",470.0,5.8,44.1,29.4,"Snacks",100.0],["CSM France, Mondelez, Mondelez International, Oreo - Donut",481.0,5.1,50.9,28.0,"Snacks",72.0],["Csm - One spray",895.0,0.0,0.0,99.5,"Fats & Nuts",100.0],["Csm",364.0,7.7,33.0,22.0,"Carbs",100.0],["Csm Bakery Solutions - Croissant",370.0,7.0,31.0,24.0,"Carbs",100.0],["CSteaks hachés 15% MG pur bœuf les 6 steaks de 100 g Format",215.0,20.0,0.0,15.0,"Protein",100.0],["César moront - Chorizo entier",498.0,18.0,3.0,46.0,"Carbs",100.0],["César Moroni - Chorizo extra-fort",498.0,18.0,3.0,46.0,"Carbs",100.0],["César Moroni - Fuet",453.0,27.0,3.0,37.0,"Carbs",100.0],["César Moroni - Chorizo Doux Moroni x2, 400g + Cadeau Gratuit",498.0,18.0,3.0,46.0,"Carbs",100.0],["César Moroni - Chorizo Fort",498.0,18.0,3.0,46.0,"Carbs",100.0],["César Moroni - Chorizo Doux à Griller",466.0,17.0,2.7,43.0,"Carbs",100.0],["César Moroni - Chorizo à Grillé Aux Herbes De Provence, 330g",466.0,17.0,2.7,43.0,"Carbs",100.0],["César Moroni - Chorizo avec piment rouge de Murcie Doux (+10% gratuit)",498.0,18.0,3.0,46.0,"Carbs",100.0],["César Moroni, Moroni - Chorizo Fort aux piments rouges",498.0,18.0,30.0,46.0,"Carbs",100.0],["César Moroni - Chorizo Extra Fort",498.0,18.0,3.0,46.0,"Carbs",100.0],["César Losfeld - Galet du blanc nez",305.0,18.2,0.9,25.4,"Dairy",100.0],["César Losfeld - Carré du Boulonnais",305.0,18.2,0.9,25.4,"Dairy",100.0],["César Losfeld - Pavé du Nord Demi-Vieux (26,5% MG)",336.5,24.5,0.0,26.5,"Dairy",100.0],["César Losfeld - Tranches Pave Light (18% MG)",282.0,30.0,0.0,18.0,"Dairy",100.0],["César Losfeld, La Reine du Nord - Pavé du Nord jeune",346.0,24.5,0.0,27.5,"Dairy",100.0],["César Losfel, La Reine du Nord - Pavé du Nord demi-vieux",346.0,24.5,0.0,27.5,"Dairy",100.0],["CSF (Carrefour Supermarchés France), Chez Carrefour Sélectionné par nos Bouchers !, Groupe Carrefour - Steak haché (x 2), Pur Bœuf (5 % MG)",231.0,23.8,0.0,15.1,"Protein",100.0],["CSF (Carrefour Supermarchés France), Chez Carrefour Sélectionné par nos Bouchers !, Chez tante edith, Groupe Carrefour - Saucisse de Toulouse, Pur Porc (x 4)",271.0,14.0,1.6,23.0,"Protein",100.0]]`);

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
