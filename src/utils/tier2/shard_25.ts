import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["25 Belgian Chocolaté TRIPLE CHOCOLATE Cookie Bites",498.0,6.2,59.7,25.4,"Snacks",100.0],["250 - Blueberry Bagel Aunt Millie",266.0,10.6,53.2,2.1,"Beverages",100.0],["старий порицьк - 2,5% молоко органічне коров'яче пастеризоване",53.0,2.9,4.7,2.5,"Dairy",100.0],["2500 mass extrem",375.4,10.5,81.1,0.9,"Carbs",285.0],["Вкусвилл - Йогурт черника 2,5%",61.3,3.0,6.7,2.5,"Dairy",100.0],["2,5 KG Lentilles Corail",332.0,23.8,56.3,1.3,"Carbs",100.0],["250G Basilic",36.0,3.5,2.6,0.3,"Beverages",100.0],["250G Echalote Daregal",48.0,1.4,9.3,0.1,"Carbs",100.0],["250G Saucisse Seche Des Pyrenees Salaison Pyreneenne",398.0,28.0,1.2,31.0,"Carbs",100.0],["250G Caramel Lait Frais Isigny",403.0,2.4,78.7,8.6,"Carbs",100.0],["250G Caramel Dur Creme Dupont D'isigny",414.0,1.6,82.0,8.8,"Carbs",100.0],["250G Baton De Berger Noix Justin Bridou",485.0,24.0,2.7,42.0,"Carbs",100.0],["2.5KG Meli Melo Poivrons Rouges Et Verts Daucy",36.0,1.1,3.6,0.5,"Carbs",100.0],["25 mini empanadas au boeuf",242.0,7.5,27.0,11.0,"Carbs",100.0]]`);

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
