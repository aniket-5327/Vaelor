import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Sgombro grigliato",453.0,12.0,0.0,45.0,"Carbs",100.0],["S. G. Diversified Products Inc - Premiere Moison, Organic Flaxseed Bread",244.0,8.9,42.2,4.4,"Beverages",45.0],["S. G. Diversified Products Inc - Premiere Moison, Organic Spelt Bread",241.0,7.4,48.1,0.9,"Beverages",54.0],["s!gnal - whole kernel corn",56.0,1.6,12.8,0.4,"Carbs",125.0],["Sgaia Original plant Based Steak",179.0,30.0,10.4,1.8,"Beverages",30.0],["Sgaia - Pepperoni Slices",198.1,35.0,9.1,2.7,"Carbs",100.0],["Sgaia - Veganer Festtags-braten",205.0,26.5,9.9,6.1,"Carbs",100.0],["Sgambaro’s - Three Mustard Dill Sauce",533.3,0.0,6.7,53.3,"Carbs",30.0],["Sgambaros - Salmon Burger",149.1,19.3,2.6,6.1,"Protein",114.0],["SGAMBARO - Penne Medie Rigate",351.0,13.0,66.0,2.5,"Carbs",100.0],["Sgombro alla mediterranea",247.0,19.0,0.5,18.8,"Carbs",100.0],["SGC Swiss Consumer Goods,St. Alpine - Spitzbuben",442.0,6.2,68.6,15.4,"Snacks",100.0],["Sgombro",170.0,17.0,0.5,11.1,"Carbs",946.0],["Sgombro affumicato al pepe",247.0,19.0,0.5,18.8,"Carbs",100.0],["Sgombro al pepe",247.0,19.0,0.5,18.8,"Carbs",100.0],["Sgombro al naturale",247.0,19.0,0.5,18.8,"Protein",100.0],["SG SAS - Tielles Sétoises- tourte aux calamars",285.0,8.5,29.4,14.4,"Vegetables",110.0]]`);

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
