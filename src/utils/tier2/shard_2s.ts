import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["2 steaks attendris",119.0,20.0,0.5,4.3,"Beverages",100.0],["2 saucisses sèches",382.0,33.0,1.3,28.0,"Carbs",100.0],["2's Iced and Creamed Cookies",343.0,3.2,46.5,15.4,"Dairy",100.0],["2 saucisses supérieures à cuire",246.0,20.0,1.0,18.0,"Carbs",100.0],["2 saucisses de couenne",213.0,17.0,0.1,16.0,"Carbs",100.0],["2 saucisses fumées",229.0,17.0,0.1,18.0,"Carbs",100.0],["2 saucisses veau d’Aveyron et du Segala",157.0,20.0,0.0,8.8,"Carbs",100.0],["2 Saucisses Veau d'Aveyron",157.0,20.0,0.0,8.8,"Carbs",100.0],["2 saucisses Veau d’Aveyron et du Ségala",157.0,20.0,0.0,8.9,"Carbs",100.0],["2 saucisses de Toulouse brasse",245.0,14.0,2.2,20.0,"Carbs",100.0],["2 steak haché bio",184.0,19.0,0.0,12.0,"Beverages",100.0],["2 Steak haché",169.0,20.6,0.0,9.8,"Protein",100.0],["2 saucisses de porc",199.0,17.0,0.3,14.0,"Carbs",100.0],["2 soufflés individuels",182.0,8.8,11.4,11.0,"Carbs",100.0],["2 soufflés",240.0,16.0,6.9,17.0,"Carbs",100.0]]`);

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
