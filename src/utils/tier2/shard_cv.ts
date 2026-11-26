import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["CVS - Daily Fiber - Berry",258.6,0.0,86.2,0.0,"Fruits",5.8],["CVS - Roasted & Salted California Shelled Pistachios",582.0,24.9,10.2,46.4,"Carbs",25.0],["Cvs Pharmacy, Gold Emblem - Dried tart cherries",350.0,2.5,80.0,0.0,"Carbs",100.0],["CVS Health - Whey Protein Vanilla",389.0,73.0,8.2,6.9,"Protein",39.0],["Cvs Pharmacy - Jelly beans",400.0,0.0,93.0,0.0,"Snacks",100.0],["Cvs Pharmacy - Simple nut blend",200.0,6.0,7.0,18.0,"Fats & Nuts",100.0],["CVS Health - Daily Fiber",375.0,0.0,91.7,0.0,"Carbs",12.0],["CVS - Daily fiber",258.6,0.0,86.2,0.0,"Carbs",5.8],["Cvs Pharmacy Inc., Gold Emblem - Gold emblem abound, strawberry crisps",400.0,13.3,80.0,0.0,"Snacks",7.5],["Cvs Pharmacy Inc., Gold Emblem - Gold emblem, abound, veggie chiips",464.0,3.6,53.6,21.4,"Protein",28.0],["CVS Health - Electrolyte adult",25.0,0.0,6.0,0.0,"Carbs",360.0],["Côvo,Martins & Rebello - Queijo de Cabra Curado com Colorau Curado Reserva",416.0,21.0,3.5,35.0,"Dairy",100.0],["Cvs - Power booster snack",225.0,11.0,9.5,14.5,"Snacks",200.0],["CVC Capital Partners, Continental Foods, Royco - Soupe à l'Indienne",65.4,1.1,8.7,2.8,"Beverages",200.0],["CVC Capital Partners, Continental Foods, Royco - Bouillon à la chinoise",29.5,0.9,5.5,0.2,"Beverages",200.0],["CVC Capital Partners, Continental Foods, Liebig - PurSoup’ Mouliné de Légumes d’Hiver - Pommes de terre, Poireaux, Lentilles",40.0,1.4,4.6,1.4,"Beverages",250.0],["CVC Capital Partners, Continental Foods, Liebig - Bisque de homard",71.0,2.3,7.1,3.6,"Carbs",100.0],["CVC Capital Partners, Continental Foods, Liebig - Gazpacho",26.0,0.5,2.6,1.3,"Beverages",250.0],["CVC Capital Partners, Continental Foods, Liebig - velouté de cresson",33.0,0.8,5.5,0.7,"Dairy",250.0],["CVC Capital Partners, Continental Foods, Liebig - Soupe de Poissons aux Aromates",33.0,2.6,3.4,1.0,"Protein",250.0],["CVC Capital Partners, Continental Foods, Royco - Crème de Champignons",42.0,0.4,4.4,2.5,"Carbs",100.0],["CVC Capital Partners, Continental Foods, Royco - Légumes & Mini Pâtes",53.0,0.8,8.0,2.0,"Carbs",200.0]]`);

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
