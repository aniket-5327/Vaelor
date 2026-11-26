import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Xplosive Nz - Isolate Protein Vanilla Ice Cream",372.1,83.3,5.3,2.3,"Protein",30.0],["Xplosiv - NZ Isolate",111.4,23.9,1.3,0.8,"Carbs",100.0],["XP labs - New Zealand Whey Peanut Butter Cup IsoXP",375.0,78.1,3.1,3.1,"Protein",32.0],["XP Labs - Probiotic IsoXP New Zealand Whey",375.0,78.1,3.1,3.1,"Protein",32.0],["Xp Labs - ISOXP Chocolate",375.0,78.1,3.1,3.1,"Snacks",32.0],["XP LABS - Probiotic ISOXP - Peanut Butter Cup",375.0,78.1,3.1,3.1,"Dairy",32.0],["XP Labs - Whey Grassfed Milk Chocolate Protein",363.6,75.8,9.1,3.0,"Protein",33.0],["Xp Labs - Whey Xp Grassfed Shake Milk Chocolate",363.6,75.8,9.1,3.0,"Protein",33.0],["XP Labs - ISOXP Grass-Fed Whey",375.0,78.1,3.1,3.1,"Protein",32.0],["XP Labs - IsoXP Vanilla Ice Cream Grass-Fed Whey",375.0,78.1,3.1,3.1,"Protein",32.0],["XP Labs - ISOXP Grass Fed Whey",375.0,78.1,6.2,3.1,"Protein",32.0],["Xplosiv - Protein Water Watermelon Splash",369.3,85.5,3.5,1.0,"Protein",20.0],["Xplosiv - Vegan protein Water",63.8,14.3,0.9,0.0,"Protein",100.0],["Xpro - Iso X Protein",370.0,83.3,5.3,1.7,"Protein",30.0],["XP2 - Salt Head: Salty Grapefruit Smash",0.0,0.0,0.0,0.0,"Fruits",8.1],["XP2 - Salt Head Electrolyte Formula",0.0,0.0,0.0,0.0,"Carbs",8.3],["XPN Casein-X Vanilla",343.8,81.2,1.9,1.2,"Carbs",32.0],["XPN - PURE ISO PROTEIN POWDER",360.0,90.0,0.0,0.0,"Protein",30.0],["Xpn - Isoxtrem",357.6,89.4,0.0,0.0,"Carbs",30.2],["XPN - Gainer",230.0,17.0,39.0,0.6,"Carbs",100.0],["Xpn - Pure ISO Érable",360.0,90.0,0.0,0.0,"Carbs",30.0],["XPN - Whey-X",348.6,65.7,11.4,4.3,"Protein",35.0],["XPN - Whey Chocolat",348.6,65.7,11.4,4.3,"Protein",35.0],["XPN Supplements - Iso xtrem",372.4,93.1,0.0,0.0,"Carbs",29.0],["Xpn - Maltodextrine",400.0,0.0,100.0,0.0,"Carbs",45.0],["Xpn - Carb Load",352.0,0.0,88.0,0.0,"Carbs",50.0],["XPN - WHEY-X natural Maple",348.6,65.7,11.4,4.3,"Protein",35.0],["XPN - isolate",348.6,65.7,11.4,4.3,"Carbs",35.0],["XPN - Whey-X vanille",348.6,65.7,11.4,4.3,"Protein",35.0],["XPN - ISO XTREM CLASSIC SERIES Chocolate",357.6,89.4,0.0,0.0,"Snacks",100.0],["XPN Iso Xtrem Classic Pineaple & Mango - Iso xtrem",360.0,90.0,0.0,0.0,"Fruits",30.0],["XPN - Pure beef",386.7,66.7,26.7,1.3,"Protein",15.0],["Xpn - WHEY - Mochaccino",357.6,89.4,0.0,0.0,"Protein",30.2],["XPN - Whey-X Protein Powder (Mochaccino)",348.6,65.7,11.4,4.3,"Protein",35.0],["XPN - Whey-X classic series Mochaccino",348.6,65.7,11.4,4.3,"Protein",35.0],["XPN - Barre proteiné",350.0,15.0,48.0,11.0,"Protein",100.0],["Xpn - Delta Charge",248.6,0.0,62.2,0.0,"Carbs",37.0],["Xpn - Protéines Xpn",348.6,65.7,11.4,4.3,"Carbs",35.0],["XPN - Craquelins Collation Protéinée",454.5,45.5,36.4,15.2,"Carbs",33.0],["XPN - Iso Xtrem - Xpn",360.0,90.0,0.0,0.0,"Carbs",30.5],["XPN - Whey-X Vanilla-Raspberry Flavor",348.6,65.7,11.4,4.3,"Protein",35.0],["Xpn - Burn-X",0.0,0.0,0.0,0.0,"Carbs",473.0],["Xpn - Delta Électrolytes",0.0,0.0,0.0,0.0,"Carbs",10.0],["XPN - Pure Collagen",386.7,66.7,26.7,1.3,"Carbs",15.0],["XPN - Whey-X Vanille-Framboise",348.6,65.7,11.4,4.3,"Protein",35.0]]`);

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
