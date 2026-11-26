import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Tgf - Soya katori",515.0,10.0,58.0,27.0,"Carbs",20.0],["TGI Fridays - Loaded Potato Skins Cheddar & Bacon",234.6,8.6,16.0,14.8,"Vegetables",81.0,81.0],["TGI Fridays - Boneless Chicken Bites Buffalo Style",166.7,11.9,17.9,5.4,"Protein",84.0],["TGI Fridays - Mozzarella Sticks with Marinara Sauce",312.5,11.5,35.4,13.5,"Dairy",96.0,32.0],["TGI Fridays - Chicken Wings Buffalo Style",190.5,14.0,4.2,15.4,"Protein",85.0],["Tgi Fridays - Boneless Chicken Bites, Honey Bbq",213.0,13.9,22.6,7.2,"Protein",84.0],["TGI Fridays - Original bbq sauce",14.0,0.0,3.5,0.0,"Carbs",16.0],["TGI Fridays - Whiskey sauce",212.1,3.0,51.5,0.0,"Carbs",33.0],["TGCS Co - Habanero mustard sauce",100.0,0.0,20.0,0.0,"Carbs",5.0],["TGI FRIDAYS Potato Skins Sour Cream & Onion",500.0,3.6,53.6,32.1,"Dairy",28.0],["TGI Fridays - Potato Skins Chips",500.0,4.0,52.0,32.0,"Snacks",50.0],["TGI Fridays - Potato Skins Style Snack Chips Cheddar & Bacon",504.0,4.0,52.4,32.3,"Snacks",49.6],["TGI Fridays - Potato Skins Style Snack Crisps Cheddar & Bacon",536.0,3.6,53.6,32.1,"Beverages",100.0],["T. glacé",5.4,0.0,1.7,0.0,"Carbs",100.0],["TGI Fridays - Pulled Pork with Mac & Cheese",201.9,9.0,21.5,9.0,"Protein",312.0],["TGI FRIDAYS - Chicken & Mashed Potatoes",138.0,9.1,17.8,3.4,"Protein",297.0],["TGI Fridays - Chicken Fettuccine Alfredo",138.0,10.4,15.2,3.4,"Protein",297.0],["TG - Lentilles verte BIO",329.0,25.1,44.5,1.8,"Carbs",100.0],["TGB - Brioche TGB",273.0,9.2,48.0,4.3,"Carbs",80.0],["TGB - Pan Hot Dog",266.0,8.4,48.0,4.0,"Beverages",100.0],["TGB - Pan de hamburguesa",271.2,9.9,47.0,3.8,"Carbs",80.0],["TGB - Pan",307.0,12.0,53.0,4.4,"Carbs",100.0],["T-Glacé saveur pêche",29.0,0.0,7.1,0.0,"Beverages",100.0]]`);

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
