import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["ïogo - Strawberry Cheesecake Yogurt Bars",187.5,3.8,28.8,6.2,"Dairy",80.0],["OGA salade",200.0,5.0,18.0,12.0,"Vegetables",100.0],["Oggs",18.0,1.4,2.8,0.1,"Carbs",100.0],["OG Ghee - Clarified And Caramelized Butter",923.1,0.0,0.0,100.0,"Fats & Nuts",13.0],["Ïogo smoothie",55.0,2.5,10.0,0.0,"Beverages",100.0],["Ïogo nanö",50.0,2.0,9.0,1.0,"Carbs",100.0],["Ïogo",90.0,3.0,15.0,1.5,"Carbs",100.0],["ïogo - Iogo immuni-T",80.0,3.0,12.0,2.0,"Carbs",100.0],["Ogo pop",360.0,1.0,82.0,1.0,"Carbs",100.0],["OGGI - QUATTRO FORMAGGI",221.6,6.6,34.7,7.2,"Carbs",167.0],["Oggi - GF Roman Style Flatbread",179.2,4.0,31.2,4.6,"Carbs",173.0],["Ognion et canberge confit",233.3,0.3,60.0,0.0,"Carbs",100.0],["Ogeu - Eau minerale naturelle",0.0,0.0,0.0,0.0,"Beverages",100.0],["Ogeu limonade",31.0,0.0,7.8,0.0,"Carbs",100.0],["Oggiano Carmelo - Pane sardo",230.0,7.3,48.2,0.9,"Carbs",150.0],["Ogaza 9 nueces y 6 calabaza",240.0,6.6,41.0,4.8,"Carbs",100.0],["O'Grady - Cheddar",392.0,26.0,0.1,32.0,"Dairy",100.0],["Ogeu - Eau minérale naturelle gazeuse",0.0,0.0,0.0,0.0,"Beverages",1000.0],["Ogeu l'originale fines bulles",0.0,0.0,0.0,0.0,"Beverages",100.0],["Ogeu - Eau minérale naturelle - Fine Pétillante",0.0,0.0,0.0,0.0,"Beverages",100.0],["Ogeu Intense",0.0,0.0,0.0,0.0,"Beverages",100.0],["OGEU",0.0,0.0,0.0,0.0,"Beverages",1000.0],["Ogeu - Eau minérale naturelle source ogeau",0.0,0.0,0.0,0.0,"Beverages",100.0],["Ogeu source du roy",0.0,0.0,0.0,0.0,"Beverages",100.0],["Ogeu fruiz",30.0,0.0,7.3,0.0,"Carbs",100.0],["Ogeu - Eau minerale",0.0,0.0,0.0,0.0,"Beverages",100.0],["Ogeu - Eau minérale naturelle",0.0,0.0,0.0,0.0,"Beverages",100.0],["Ogeu - Sowest Cola Zero",0.0,0.0,0.0,0.0,"Beverages",200.0],["OGEU FRUIZZ",30.0,0.0,7.3,0.0,"Carbs",100.0],["Ogeu fruizz orange",42.0,0.1,10.2,0.0,"Beverages",100.0],["Ogeu - Eau minerale Naturelle Ogeu - 75cl",0.0,0.0,0.0,0.0,"Beverages",100.0],["Ogeu saveur citron vert",1.0,0.0,0.0,0.0,"Beverages",100.0],["Ogeu petillante citron",2.0,0.0,0.0,0.0,"Beverages",100.0],["Ogeu - Eau gazeuse saveur fraise",21.0,0.0,5.0,0.0,"Beverages",100.0],["Ogeu, Ogeu Pyrénées - Boisson Gazeuse - Saveur Citron, Citron Vert",1.0,0.0,0.0,0.0,"Beverages",100.0],["Ogeu Limonade Zero",1.0,0.0,0.0,0.0,"Beverages",100.0],["Ogeu - Citronnade",20.0,0.1,4.9,0.0,"Beverages",100.0],["Ogeu - Orangeade",21.0,0.0,5.1,0.0,"Beverages",100.0],["Ogeu Limonade Bio",31.0,0.0,7.8,0.0,"Beverages",100.0],["Ogeu - Limonade des Neiges",31.0,0.0,7.8,0.0,"Beverages",100.0],["Ogeu - Limonade zéro",1.0,0.0,0.0,0.0,"Beverages",100.0],["Ogeu, Sowest - Sowest Cola",42.4,0.0,10.6,0.0,"Beverages",100.0],["OGEU Pyrénées",0.0,0.0,0.0,0.0,"Beverages",1000.0],["Ogeu - Limonade Ogeu, Bouteille",31.0,0.0,7.8,0.0,"Beverages",100.0],["Ogeu, Limonade sans sucre, eau minérale nat des Pyrénées",1.0,0.0,0.0,0.0,"Beverages",100.0],["Ogeu - Eau Minérale Naturelle Ogeu",0.0,0.0,0.0,0.0,"Beverages",100.0],["OGEU - Limonade artisanale",30.0,0.0,7.4,0.0,"Carbs",100.0],["OGK Sushi - Salmon leaf",190.0,10.0,15.4,9.6,"Protein",100.0]]`);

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
