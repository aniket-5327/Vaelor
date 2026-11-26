import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Ezee Sub Sauce Original Recipe",400.0,0.7,6.7,46.7,"Carbs",100.0],["Ezekiel English Muffin",210.5,10.5,39.5,1.3,"Beverages",100.0],["Ezekiel Bread",235.3,11.8,44.1,1.5,"Carbs",34.0],["Ezekiel 4:9 - English Muffins Cinnamon Raisin",236.8,10.5,50.0,0.0,"Beverages",38.0],["Ezekiel 4:9 Low Sodium Sprouted Crunchy Cereal",333.3,14.0,66.7,1.8,"Carbs",57.0],["Ezekiel - Pita Bread",234.0,14.9,42.6,1.1,"Carbs",47.0],["Ezygo - ข้าวไก่ทอด",203.3,8.0,32.7,4.3,"Carbs",300.0],["Ezekial - Ezekiel flourless bread",235.3,14.7,44.1,2.9,"Carbs",34.0],["Řeznikův talíř - Krůtí prsní šunka",83.0,17.2,1.4,0.9,"Carbs",100.0],["EZ Whey - Yogurt, Protein, Drink Lemon Pie",92.0,11.2,2.8,4.0,"Protein",250.0],["EZ Whey - Yogurt Protein Drink Mango Passion",114.0,10.4,10.8,3.6,"Protein",250.0],["EZ Whey - Mixed Berries",116.0,10.4,11.2,3.6,"Protein",250.0],["E-z build gingerbread house",400.0,3.3,70.0,10.0,"Carbs",100.0],["Ezekiel organic chia & sunflower seed bread pain, organic chia & sunflower seed ezekiel",183.0,8.3,31.7,3.3,"Beverages",60.0],["Ezic Tavuk Dolma - Chicken Stuffed With Besamel",213.0,17.0,4.0,15.0,"Protein",400.0],["Ezequiel - Lomo embuchado extra taco",223.0,42.0,1.0,6.1,"Protein",100.0],["Ezequiel - Cecina vacuno loncheada",212.0,39.4,1.0,6.0,"Carbs",100.0],["Ezequiel salchichón extra herradura",455.0,25.8,5.4,36.7,"Carbs",100.0]]`);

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
