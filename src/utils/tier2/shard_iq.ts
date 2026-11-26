import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["IQ BAR - Chocolate Mint Chip",377.8,26.7,22.2,26.7,"Snacks",45.0],["IQ Bar - Salted Caramel Chip",377.8,26.7,20.0,24.4,"Snacks",45.0],["IQ BAR BITES",391.3,21.7,47.8,26.1,"Protein",23.0],["IQ NUTRITION - ISO WHEY",368.0,92.0,0.0,0.0,"Protein",100.0],["IQ bar",355.6,26.7,26.7,22.2,"Snacks",45.0],["IQ Bar - Peanut Butter Chip",355.6,26.7,26.7,22.2,"Dairy",45.0],["IQ BAR - Almond Butter Chip",400.0,26.7,20.0,28.9,"Protein",45.0],["IQ BAR - Chocolate Sea Salt",377.8,26.7,22.2,26.7,"Protein",45.0],["IQ BAR - Lemon Blueberry",400.0,26.7,22.2,26.7,"Protein",45.0],["Iqbar - Matcha Chai",400.0,26.7,20.0,28.9,"Carbs",45.0],["IQ Bar - Wild Blueberry",400.0,26.7,20.0,26.7,"Protein",45.0],["IQ Bar - Banana Nut",377.8,26.7,22.2,26.7,"Protein",45.0],["IQ Mix",200.0,0.0,20.0,0.0,"Carbs",100.0],["IQ BAR - Toasted Coconut Chip IQ BAR",400.0,26.7,20.0,28.9,"Protein",45.0],["Iqjoe - Original Black",250.0,12.5,50.0,0.0,"Carbs",8.0],["IQ Bar - Toasted Coconut Chip",400.0,26.7,20.0,28.9,"Snacks",45.0],["IQF - Fresh Frozen White Shrimp",107.1,20.5,0.9,1.8,"Protein",113.4],["i QUE VIVA ESPAÑA - Paella Reis",349.0,7.3,78.0,0.6,"Carbs",100.0],["i Que Vivaldi Espana! - Paella Style",153.0,2.5,28.0,3.3,"Carbs",100.0],["I Que Viva Espana - Croquetas Con Chorizo Y Queso",307.0,7.6,24.4,19.6,"Protein",200.0],["i Que Viva Espana - Pan Tostado Knusprig geröstetes Brot mit Tomate und Oregano",514.0,9.4,51.0,29.0,"Carbs",100.0],["I que ... - Frikadellen",306.0,15.0,12.0,22.0,"Carbs",100.0]]`);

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
