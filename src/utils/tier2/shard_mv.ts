import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["MV Vargas - Peppered Beef Jerky",321.4,50.0,7.1,8.9,"Protein",28.0],["Mövenpick - Sauce à salade",414.6,0.7,1.7,45.0,"Vegetables",100.0],["Mövenpick - Coeur de saumon. Fume",165.0,23.0,0.5,11.0,"Protein",110.0],["Mövenpick - cœur de sumon fumé",195.0,23.0,0.5,11.0,"Protein",100.0],["MV - Pork Sisig",199.0,21.0,4.0,11.0,"Protein",100.0],["Mövenpick - Saumon sauvage coho",109.0,25.0,0.7,1.0,"Carbs",110.0],["Mövenpick - Rauchlachs-Tatar bio",200.0,15.0,0.6,15.0,"Carbs",100.0]]`);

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
