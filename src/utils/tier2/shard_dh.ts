import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Dharama - Salvado planificado",254.0,7.6,52.0,1.8,"Beverages",50.0],["Dharma - Pan Pampeano",131.0,4.5,27.0,2.5,"Carbs",50.0],["Dhal de lentilles",84.0,4.2,9.2,2.6,"Carbs",100.0],["Dharti - Soya Chunks",440.0,35.0,30.0,20.0,"Carbs",20.0],["Dhanraj - Kesar Mango Pulp Sweetened",100.0,0.0,25.0,0.0,"Snacks",100.0],["Dhal indien",290.0,10.0,40.0,10.0,"Carbs",100.0],["Dhal de lentilles corail",143.0,4.1,19.0,4.9,"Carbs",100.0],["Dhermy",109.0,18.0,0.0,1.4,"Carbs",100.0],["dhul - Flan de huevo sin lactosa",153.0,5.4,26.0,4.5,"Carbs",100.0],["Dhalluin - Jambon cuit sup",126.0,21.0,0.5,4.4,"Carbs",100.0],["dhul - Flan",76.0,6.1,14.0,5.0,"Carbs",100.0],["Dhul - Flan de Huevo",145.0,5.1,24.0,3.2,"Carbs",100.0],["dhv - Croquante aux amandes",411.3,1.2,91.5,4.5,"Carbs",250.0],["Dhumeaux, Sans marque - Farine de blé Type 65",350.0,8.9,73.0,1.5,"Beverages",100.0]]`);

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
