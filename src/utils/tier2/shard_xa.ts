import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Xact protein bar",250.0,15.0,16.0,14.0,"Protein",50.0],["Xanthan gum",348.0,6.0,81.0,0.0,"Carbs",100.0],["Xavier Rosé",22.9,0.0,5.1,0.0,"Beverages",100.0],["Xact - Fruit",333.3,0.3,83.3,0.0,"Fruits",30.0],["XACT - Lemon Energy Fruit Bar",333.3,0.0,83.3,0.0,"Fruits",30.0],["Xact - Fruit bar",333.3,0.0,83.3,0.0,"Fruits",30.0],["Xact",500.0,30.0,36.0,28.0,"Carbs",100.0],["Xact - Chocolate Wafer Protein Vanilla",500.0,30.0,32.0,28.0,"Protein",50.0],["Xact - Barre vélo",250.0,15.0,18.0,14.0,"Carbs",50.0],["Xact Energy",292.7,0.0,73.2,0.0,"Carbs",41.0],["Xact - Immediate Recovery Chocolate Flavour Drink Mix",405.8,20.3,63.8,7.2,"Beverages",69.0],["Xact - Gaufrette protéine",500.0,30.0,32.0,28.0,"Carbs",50.0],["XACT protein chocolate",500.0,30.0,36.0,28.0,"Protein",50.0],["Xact - Chocolate Protein Wafer Bar",500.0,30.0,36.0,28.0,"Protein",50.0],["Xaca Cantina - Cinnamon Churro Tortilla Chips",500.0,7.1,60.7,28.6,"Snacks",28.0],["Xaca Cantina - Chile And Lime Tortilla Chips",500.0,7.1,57.1,28.6,"Snacks",28.0],["Xaca Cantina - Hot Honey Tortilla Chips",500.0,7.1,60.7,28.6,"Snacks",28.0],["xavie's granola pure toasted nuts",571.0,20.0,17.0,45.0,"Beverages",100.0],["xata roxa - Cachopo de ternera con jamón y queso",164.0,24.5,12.2,2.0,"Carbs",100.0],["Xampinyons",28.0,2.6,3.6,0.5,"Carbs",100.0],["Xampinyons de Son Fullana - Champiñones",31.0,1.8,4.0,0.3,"Carbs",100.0],["Xampinyons de Son Fullana",31.0,1.8,4.0,0.3,"Carbs",100.0],["Xai pais",244.0,16.0,0.5,20.0,"Carbs",100.0],["Xata Roxa - Cachopo de ternera",164.0,0.0,12.1,2.0,"Carbs",100.0],["xata roxa - Cachopo de Ternera Asturiana",164.0,24.5,12.0,2.0,"Carbs",100.0],["xata roxa - Ternera Magra 2ª",101.0,22.8,0.0,1.2,"Carbs",100.0],["Xata Roxa - Cachopo",174.0,24.8,17.5,2.1,"Carbs",100.0],["xata roxa - Asturiana estofat",101.0,22.8,0.0,1.2,"Carbs",100.0],["Xavier Thuret - Spécialité au thé Earl Grey",228.0,0.0,57.0,0.0,"Beverages",100.0]]`);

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
