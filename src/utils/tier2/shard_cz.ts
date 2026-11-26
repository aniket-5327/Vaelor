import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Czech virus - Pure Elite CFM Cokolada",385.0,77.0,5.7,6.0,"Carbs",30.0],["C+Zinc",0.0,0.0,0.0,0.0,"Carbs",5.0],["Czekolateria,Lidl,Sama Słodycz - Mleczko o smaku waniliowym",415.0,1.8,67.0,15.0,"Snacks",100.0],["Czekolateria,Lidl - Galaretki o smaku wiśniowym w czekoladzie",391.0,1.0,77.0,8.0,"Snacks",100.0],["Czekolateria,Lidl,Que Viva Espana - Baton Arcy Orzech",536.0,9.3,46.0,34.0,"Snacks",42.0],["Czas Na Grill - Karkówka Grillowa Marynata Paprykowa",167.0,14.5,1.8,11.4,"Carbs",100.0],["Czas Na Grill - Karkówka Po Gruzińsku",183.0,15.0,1.2,13.0,"Carbs",100.0],["Czas Na Grilla - Karkówka Grillowa Marynata Ziołowa",178.0,14.0,1.2,13.0,"Carbs",100.0]]`);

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
