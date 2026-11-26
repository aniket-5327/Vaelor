import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["V spicy hot vegetable juice",18.8,0.8,3.8,0.0,"Beverages",226.8],["VSC Chocolats - Irish Cream Liquer Chocolates",446.8,2.1,53.2,21.3,"Dairy",47.0],["VS - Fresh Young Coconut Juice with Coco Bits",23.0,0.4,5.5,0.0,"Beverages",240.0],["Västerslät - Isterband",250.0,8.9,15.0,18.0,"Carbs",100.0],["Västchark - Cabanossi Stark",280.0,20.0,2.8,22.0,"Carbs",60.0],["Västgöta Kloster - Munkens Svarta",384.0,25.0,0.0,31.0,"Carbs",100.0],["Västgöta Kloster - Munkens Svarta 10%",224.0,33.0,0.0,10.0,"Carbs",100.0],["Västgöta Ost - Bondmoran",380.0,26.0,0.0,31.0,"Carbs",100.0],["vs - Gommes Propolis Miel",309.0,0.7,78.5,0.1,"Carbs",100.0]]`);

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
