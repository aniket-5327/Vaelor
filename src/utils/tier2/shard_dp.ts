import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["DPF - 4 Vol-au-Vent au Beurre",558.0,7.8,40.9,39.9,"Carbs",100.0],["DPP - White Cheddar Protein Popcorn",571.4,25.8,38.7,29.0,"Protein",31.0],["D PLUS - Baked Wheat Cake Green Tea",350.0,8.8,46.2,15.0,"Beverages",80.0],["Dépanneur Voisin - Oat And Chocolate Cookie",466.7,6.7,53.3,26.7,"Snacks",90.0,90.0],["D’pollo - Chicken franks",221.0,12.4,5.8,13.8,"Protein",100.0],["d. pablo - Bombón de higo",469.0,2.0,65.0,31.0,"Carbs",100.0],["D - Pasta with Neapolitan Sauce",192.0,0.8,35.2,5.6,"Carbs",125.0],["Dp - Stew",100.0,6.4,11.0,3.3,"Carbs",390.0],["D. Pedro",280.0,22.0,3.0,20.0,"Dairy",100.0],["Dpiù & Pisa Via Montanelli 104 - Focaccina",308.0,6.6,46.2,5.4,"Carbs",100.0],["DP 1898, GERARD - Gerard Camembert de France",293.0,20.0,0.1,24.0,"Dairy",100.0],["Dépôt Yussuf - Gari du Togo",355.0,0.9,83.4,1.3,"Carbs",100.0]]`);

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
