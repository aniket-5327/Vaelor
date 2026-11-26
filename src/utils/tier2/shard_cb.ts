import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["C.B. Dumont Co. Inc. - 100% Whole Wheat Bread",242.0,9.1,48.5,3.0,"Beverages",33.0],["CBD chocolate bar",561.0,6.6,46.2,39.6,"Snacks",100.0],["CBD COKE BOTTLES",210.0,4.8,75.6,0.0,"Carbs",100.0],["Cb Foods Bad Dawg Sausages",221.2,17.7,0.0,15.9,"Carbs",113.0],["CBD Chewing gum",178.0,0.0,73.0,0.0,"Carbs",100.0],["Cbi International - Tropi Champan Soda",46.0,0.0,11.2,0.0,"Beverages",226.8],["CBD Caramels",428.6,0.0,71.4,12.5,"Carbs",100.0],["CBD oil",569.0,22.3,28.2,33.5,"Fats & Nuts",100.0],["CBD infused sparkling drink",23.0,0.0,5.2,0.0,"Beverages",100.0],["cbd a infusée",1.0,0.1,0.2,0.0,"Carbs",100.0],["Cbd gummies",345.0,0.0,85.0,0.0,"Carbs",100.0],["CBL Munchee - Lemon Puff Biscuits",520.0,4.0,68.0,24.0,"Snacks",25.0],["Cbd chocolate",554.0,9.8,29.4,44.0,"Snacks",100.0],["CBD mint chocolate",554.0,9.8,29.4,44.0,"Snacks",100.0],["CBD Orange Chocolate",554.0,9.8,29.4,44.0,"Snacks",100.0],["Cbum - Thavage Pre workout",37.6,0.0,7.5,0.0,"Carbs",26.6],["Cbum Raw Nutrition - Whey Blend Protein (Cookies & Cream)",382.4,73.5,14.7,2.9,"Protein",34.0],["CBUM X RAW - Essentials Pre-work Citrus Grapefruit",0.0,0.0,0.0,0.0,"Fruits",13.7],["CBUM - Vanilla Oatmeal Cookie Itholate Protein Powder",363.6,80.4,9.6,0.0,"Protein",31.1],["C BUM Energy - Blue Snow Cone",1.4,0.0,0.3,0.0,"Carbs",355.0],["CB's Nuts - Organic Peanut Butter Creamy",587.5,25.0,18.8,50.0,"Dairy",32.0],["CB's Nuts - Peanut Butter",587.5,25.0,18.8,50.0,"Dairy",100.0],["CB’s Nuts - Creamunchy Organic Peanut Butter with sea salt",587.5,25.0,18.8,50.0,"Dairy",32.0],["CB Kitchen - Chicken coxinha",240.0,12.0,25.3,9.3,"Protein",75.0],["CBS, Naturgut, Penny - Bio-Shot - Kurkuma",38.0,0.8,7.5,0.3,"Beverages",100.0]]`);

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
