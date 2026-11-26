import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["3 - seed oatnut bread, 3 - seed",316.0,10.5,50.0,7.9,"Beverages",38.0],["3 Sisters - Batangas Style Longanisa Sweet Style",260.5,13.9,12.5,17.2,"Snacks",100.0],["3 saucisses sans colorant",185.0,12.0,4.8,13.0,"Carbs",100.0],["3 saucisses de Toulouse",287.0,15.0,0.5,25.0,"Carbs",100.0],["3 Stokes - Bouchées feuilletées",567.0,8.1,41.0,40.7,"Carbs",100.0],["3 sachets fraicheur de 3 biscuits, Biscuiterie de l'Abbaye - Le Grand Sablé",504.0,6.8,64.0,24.0,"Snacks",4.0],["3 saucisses a cuire fumées",272.0,17.0,1.0,22.0,"Carbs",100.0],["3 samoussas de boeuf",169.0,6.6,19.0,6.8,"Carbs",100.0]]`);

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
