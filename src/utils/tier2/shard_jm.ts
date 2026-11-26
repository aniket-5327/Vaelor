import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["J - Muffin anglais bacon œuf fromage",201.7,10.9,21.8,7.6,"Carbs",119.0],["J.M. Smucker Company, crisco - Crisco Pure Vegetable Oil",857.1,0.0,0.0,100.0,"Fats & Nuts",14.0],["Jmp Foods Llc - Honey Wheat, Whole Grain Wheat Bread",186.0,11.6,46.5,0.0,"Beverages",43.0],["Jmp Foods Llc - Big Sky Bread Company, Three Seed Whole Grain Wheat Bread",233.0,11.6,41.9,5.8,"Beverages",43.0],["Jmp Foods Llc - Big Sky Bread Company, Sourdough Rye Bread",209.0,9.3,41.9,1.2,"Beverages",43.0],["JM foods - Pulled Pork BBQ",123.7,16.4,2.7,5.2,"Protein",100.0],["JMB - Fresh asparagus",17.6,2.4,3.5,0.1,"Carbs",85.0],["JM7 Bakery - Monggo Bread Loaf",320.0,7.0,55.0,8.0,"Carbs",100.0],["JM7 Balery - Ube Bread Roll",305.3,8.4,56.8,4.7,"Carbs",95.0],["Jml - Pâtes chinoise",469.0,8.3,68.0,18.0,"Carbs",100.0],["JML - Instant Noodle",469.0,8.3,68.0,18.0,"Beverages",100.0],["JM Chark - Fläskkarré BBQ",120.0,17.0,3.0,4.0,"Carbs",100.0],["JM Kött O Chark - Fläskkarre BBQ",120.0,17.0,3.0,4.0,"Carbs",100.0],["Jm - Olives noires confites",127.0,0.5,0.0,13.2,"Fats & Nuts",100.0],["JM Maître Patissier, Jm - Bouchés",542.0,8.6,45.6,35.7,"Carbs",100.0]]`);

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
