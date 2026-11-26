import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Kvik Snack - Air Dried Beef Sausage",450.0,47.5,1.2,27.5,"Protein",80.0],["Kvik Snack - Air Dried Beef",290.0,46.2,1.2,11.2,"Protein",80.0],["Kévy - Saucisse Porc Et Bison",160.0,17.3,4.0,8.0,"Carbs",75.0],["Käv - Matcha tea latte mix",478.0,2.0,76.0,18.0,"Beverages",100.0],["Kvefja",204.0,7.2,22.0,9.5,"Carbs",100.0],["Kvarnvingen, Lidl - Kvarnvingen Rågkaka",250.0,6.9,46.0,3.0,"Beverages",100.0],["Kvarnvingen, Lidl - Kvarnvingen Lingonbröd",247.0,9.0,44.7,2.6,"Beverages",100.0],["Kvarnvingen, Lidl, Sødergården - Kladdkaka",396.0,4.1,61.9,14.1,"Snacks",50.0],["Kvarnvingen, Lidl - Kvarnvingen Frukostlimpa",266.0,7.5,50.0,4.0,"Beverages",100.0],["Kvarnvingen, Lidl - Kvarnvingen Gårdslimpa",228.5,8.5,46.6,0.9,"Beverages",100.0],["Kvarnvingen,Lidl - Kvarnvingen Havreflarn",446.0,4.8,60.0,20.8,"Snacks",100.0],["Kvarvingen - Farine",340.0,10.0,71.0,1.5,"Carbs",100.0],["Kvarnvingen, Lidl - Vetemjöl special",346.0,11.0,70.0,1.5,"Beverages",100.0],["Kvarnvingen - Havregryn",380.0,13.0,60.0,7.0,"Beverages",100.0],["Kvibille - Cheddar",388.0,24.0,0.0,32.0,"Carbs",100.0],["Kvibille - Cheddar Mild 32%",388.0,24.0,0.0,32.0,"Carbs",100.0],["Kvibille - Cheddar Lagrad 32%",388.0,24.0,0.0,32.0,"Carbs",100.0],["Kvibille - Cheddar 12 Mån 32%",391.0,25.0,0.0,32.0,"Carbs",100.0],["Kvibille - Lagrad Cheddar (32%)",384.1,24.0,0.0,32.0,"Carbs",100.0],["Kvibille - Cheddar Lagrad",388.0,24.0,0.0,32.0,"Carbs",15.0],["Kvibille - Cheddar 6 månader",388.0,24.0,0.0,32.0,"Carbs",100.0],["Kvibille - Mild Cheddar",388.0,24.0,0.0,32.0,"Carbs",100.0],["Kvibille - Cheddar 6",391.0,25.0,0.0,32.0,"Carbs",100.0],["Kvibille - Mild Cheddar 32%",384.1,24.0,0.0,32.0,"Carbs",100.0],["Kvibille - Cheddar 32%",388.0,24.0,0.0,32.0,"Carbs",100.0],["Kvibille - Cheddar Kvibille Krämig Mild 32%",388.0,24.0,0.0,32.0,"Carbs",100.0],["Kvibille - Lagrad Krämig Cheddar",388.0,24.0,0.0,32.0,"Carbs",100.0],["Kvirest - Tofu with olives",125.0,9.0,10.0,5.0,"Protein",30.0]]`);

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
