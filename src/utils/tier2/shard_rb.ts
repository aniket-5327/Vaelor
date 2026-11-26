import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["R&B Foods Inc - Mushroom Sauce",44.8,1.3,7.0,1.3,"Carbs",125.0],["R&B Foods Inc - Parmesan & Romano Sauce imp",64.0,2.4,8.8,2.4,"Carbs",125.0],["R&B Foods Inc,Ragu - Ragu Sautéed Onion & Garlic Sauce",55.6,1.6,11.1,1.6,"Vegetables",126.0],["R bar",210.0,12.0,23.0,9.0,"Carbs",1.0],["Râbles de lapin",140.0,19.0,3.4,7.0,"Carbs",100.0],["Rb - Croissant",411.8,8.8,42.6,22.1,"Carbs",68.0],["RB Foods - Organic Basmati Rice",355.6,6.7,80.0,0.0,"Carbs",100.0],["RBS Rancho Buen Sabor - Hot Doggis RBS Rancho Buen Sabor",171.9,15.8,3.5,10.5,"Carbs",57.0],["Rb",127.0,24.0,1.0,3.5,"Carbs",100.0],["Rübezahl Schokoladen, Sans marque - Calendrier de l'Avent",549.0,6.0,58.0,32.0,"Beverages",100.0],["Rübli-torte",394.0,5.5,50.9,19.1,"Carbs",100.0],["RBio - 70G EMMENTAL RAPE R. BIO SACHET S / VIDE",387.0,27.0,0.5,31.0,"Dairy",100.0]]`);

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
