import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Yissine - Bibim naengmyron korean cold noodle",258.9,8.6,53.3,1.0,"Fast Food / Rest.",197.0],["Yissine - Yessine sesame oil",800.0,0.0,0.0,93.3,"Fats & Nuts",15.0],["YIG - Ancient Grain Bread",267.9,12.5,48.2,3.6,"Carbs",56.0],["Yikes - Flax Seeds",37.0,1.9,3.0,3.0,"Fats & Nuts",1.0],["Yin smoothie cubes",96.3,5.2,20.0,0.7,"Beverages",100.0],["Yip - Apple Strawberry",19.7,0.0,4.8,0.0,"Fruits",355.0],["Yishi - Mango and Cream Oatmeal",180.0,4.0,27.0,6.0,"Dairy",40.0],["Yikes - Fire Ranch",500.0,7.1,53.6,32.1,"Carbs",28.0],["Ying Ying Soy Food - Nigeria Firm Tofu",105.9,10.6,2.4,5.9,"Protein",85.0],["Yihai IntL Products - Hot Pot Soup Base Beef Tallow",566.7,5.3,24.0,50.0,"Fats & Nuts",150.0],["YinOn - Osmanthus Sour Plum Drink",33.0,0.2,7.0,0.0,"Beverages",100.0],["Yishi - Toasted Black Sesame Oatmeal",425.0,17.5,52.5,25.0,"Carbs",40.0]]`);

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
