import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Hblabz - Iron Crown Whey",403.3,83.3,10.0,3.3,"Protein",30.0],["HBAF - Honey Butter Almond",500.0,20.0,36.7,33.3,"Dairy",30.0],["H. Bille,Mühlenhof,Penny - Delikatess-Rindersalami",223.0,21.0,1.0,15.0,"Protein",100.0],["H. Bille,Mühlenhof,Penny - Hähnchensalami mit Pflanzenfett",268.0,21.0,1.0,20.0,"Carbs",100.0],["Hbg Baguette 330g",245.0,7.3,50.3,0.9,"Carbs",100.0],["H. Bille,Mühlenhof,Penny - Puten Salami mit Pflanzenfett",313.0,21.0,1.0,25.0,"Carbs",100.0],["H. Bille, Mühlenhof, Penny - Putensalami mit Pflanzenfett",358.0,21.0,1.0,30.0,"Carbs",100.0],["Hb nutrition - HB zero whey protein",107.1,25.2,1.2,0.6,"Protein",30.0]]`);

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
