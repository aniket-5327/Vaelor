import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Tölzer Hinterschinken",122.0,24.0,1.1,2.4,"Carbs",100.0],["Tôle du chatelard",358.0,22.0,0.1,30.0,"Fats & Nuts",100.0],["TLUXAU - Mixed Lollies",339.4,0.0,82.0,0.0,"Carbs",15.0],["Tlusty - Twarog",142.0,14.0,3.5,8.0,"Carbs",100.0],["Tlant - Granola cracker",423.0,9.9,38.6,24.6,"Snacks",25.0],["TLC - Cote de porc saumurée cuite panée",231.0,15.0,10.0,14.0,"Protein",100.0],["TLC - Parisienne panée",261.0,16.0,8.7,18.0,"Protein",100.0],["TLC Landgeflügel - Hähnchenfiletschnitzel mariniert Curry",159.0,21.7,0.4,7.8,"Carbs",100.0],["TL Foods - Beurre de Cacahuete",622.0,30.0,8.6,51.0,"Dairy",100.0]]`);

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
