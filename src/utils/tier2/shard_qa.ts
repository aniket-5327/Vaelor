import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Qantu - Chocolat",573.0,8.0,43.0,40.0,"Snacks",100.0],["Qantu - Chuncho 100%",540.0,16.0,8.0,48.0,"Carbs",25.0],["QANABAR - White Chocolate Cookies & Cream Candy Bar",426.5,29.4,44.1,17.6,"Dairy",68.0],["Qarshi Industries (Pvt.) Ltd. - Jam-e-Shirin concentrated syrup 2yrs prod",35.6,0.0,8.4,0.0,"Carbs",25.0],["Qaulite & prix - Pouletflügel classic",188.0,18.0,0.5,13.0,"Carbs",100.0],["Qakhurst - Oakhurst Beef Quarter Pounders",261.2,23.6,7.1,15.4,"Protein",80.0]]`);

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
