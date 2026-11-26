import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Rödels - Bio-Frischsauerkraut",18.7,1.6,2.4,0.3,"Beverages",100.0],["R.D.T - Dried Blueberries",337.5,2.5,85.0,0.0,"Carbs",40.0],["RĀD8 - Blueberry Vanilla Sparkling Infusion",8.5,0.6,1.1,0.1,"Beverages",355.0],["Réduction -20 % Leclerc",385.0,12.0,76.0,3.0,"Carbs",100.0],["Rödel & Fils Frères - Sardines a l'huile d'olive",359.0,19.0,0.5,32.0,"Fats & Nuts",100.0],["Rödel - Sardines à L'huile Sans Arêtes Millésimées 115 GR",359.0,19.0,0.5,32.0,"Fats & Nuts",100.0],["Rödel & Fils Frères - Sardines à L'huile D'olive Et Au Poivre Vert",360.0,19.0,0.0,32.0,"Fats & Nuts",100.0],["Rödel - Sardines à l'huile d'olives et aux aromates",360.0,19.0,0.5,32.0,"Fats & Nuts",100.0],["Rödel - Sardines à l'huile d'olive et au citron",350.0,19.0,0.5,32.0,"Fats & Nuts",100.0],["Rödel & Fils frères - Thon blanc germon à l'huile d'olive vierge extra",321.0,24.0,0.5,25.0,"Fats & Nuts",100.0],["Rödel - Thon blanc au naturel RODEL",106.0,26.0,0.6,7.5,"Carbs",100.0],["Rödel & Fils Frères - Crème de moules curry",219.0,12.4,5.0,16.5,"Carbs",100.0],["Rdin d 'Orante mini cornichon secret d'herbes",42.0,1.7,6.0,0.8,"Beverages",100.0]]`);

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
