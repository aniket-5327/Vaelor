import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["1 De Beste - Libanese Wrap",252.0,8.1,51.0,1.1,"Carbs",68.0],["1de Beste - 12 Macarons",423.0,8.7,54.0,18.3,"Carbs",12.0],["1de Beste - Halal FrikandelBroodje Kip",317.0,7.5,24.0,21.0,"Carbs",130.0],["1 De Beste - Cookie double choc",426.0,6.7,58.0,18.0,"Snacks",50.0],["1de Beste - Roomboter Appeltaart",255.0,3.4,39.0,9.4,"Carbs",100.0],["1 de beste - Varkensfricandeau",141.0,25.0,0.5,4.2,"Carbs",109.0],["1 DE BESTE - Rundertartaar (2 stuks)",116.0,21.2,0.3,3.5,"Carbs",100.0],["1 demi filet poulet +",213.0,28.9,2.1,9.9,"Carbs",100.0]]`);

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
