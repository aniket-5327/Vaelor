import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["50 team bags",556.0,5.8,53.0,35.0,"Beverages",100.0],["50/50 split",36.0,0.0,8.8,0.0,"Carbs",100.0],["50-50 blend",14.3,1.1,1.0,0.5,"Carbs",100.0],["50/50",330.0,19.0,4.0,27.0,"Carbs",100.0],["50 (€/Kg 0, 99), Conad - €.1 - Schienale di Pollo",146.0,14.0,0.0,9.6,"Carbs",100.0],["500g KOUGLOF",301.0,6.5,48.3,8.3,"Snacks",100.0],["505 - Hatch Green Chile Whole Grain Tortilla Chips",466.7,6.7,56.7,25.6,"Snacks",9.0],["505 Southwestern - Chipotle Peach Salsa",50.0,0.0,10.0,0.0,"Snacks",30.0],["505 Southwestern - Medium flame roasted green chile",10.0,1.0,3.0,0.0,"Carbs",30.0],["505 Southwestern - Medium Green Chile Sauce",33.3,0.0,6.7,0.0,"Carbs",30.0],["50/50 Baby Spinach & Spring Mix Blend",14.3,1.1,1.0,0.5,"Vegetables",100.0],["5000 Years Food - Sliced Cabbage Kimchi",35.7,0.0,7.1,0.0,"Carbs",28.0],["5-000 Years Foods - Whole Cabbage Kimchi",178.6,3.6,42.9,0.0,"Carbs",28.0],["5000 Years Food- Inc. - Kimchi",35.7,0.0,7.1,0.0,"Carbs",28.0],["50% proteine chips",416.0,50.0,39.0,5.9,"Protein",100.0],["50 Cal Labz - Iso Ammo Whey Protein Isolate Hoorah Chocolate",344.8,75.9,10.3,3.4,"Protein",29.0],["50 - Cezerye",292.0,4.1,56.2,11.6,"Carbs",50.0],["Вкусвилл - Хачапури (500г)",247.7,12.6,32.9,7.3,"Carbs",125.0],["50 mini festive & christmas tree",298.0,6.4,29.0,17.0,"Carbs",100.0],["50 % FETT - FOURME D'AMBERT g.U.",331.0,21.0,1.1,27.0,"Carbs",50.0],["Долапа - Суджук Смес 50/50",351.0,29.0,2.6,25.0,"Carbs",100.0],["500G Glace Viande Chef",268.0,12.0,21.0,15.0,"Carbs",100.0],["50G Persillade Daregal",104.0,4.0,8.0,5.3,"Carbs",100.0],["500G Pois Chiches Chaperon",345.0,21.7,53.0,0.8,"Carbs",100.0],["50CL PELICAN ROUGE BOITE",74.0,0.8,8.1,0.6,"Carbs",100.0],["50 MADELEINES",402.0,5.8,59.6,15.6,"Snacks",100.0],["50 mini saucisses feuilletés",290.0,8.1,21.7,18.6,"Carbs",100.0],["50 Mini-Craquelins",375.0,12.0,75.0,3.0,"Carbs",100.0],["500G Galettes Fines Biscuiterie Du Cotentin",480.0,7.5,70.0,18.0,"Snacks",100.0]]`);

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
