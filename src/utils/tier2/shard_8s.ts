import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["8” Sub Rolls - West Tower Bakery",247.8,8.0,49.6,2.2,"Carbs",113.0],["8 salted caramel florentines",560.0,7.2,52.0,35.0,"Carbs",100.0],["8 sweet pancakes",268.0,4.8,38.0,10.0,"Snacks",100.0],["8 saucisses de Flandres",238.0,10.0,2.2,17.0,"Carbs",100.0],["8 saucisses fumées",278.0,15.0,0.6,24.0,"Carbs",100.0],["8 Samoussas bœuf curry",248.0,10.0,15.0,16.0,"Carbs",100.0],["8 steaks hachés pur bœuf halal surgelés",216.0,20.0,0.0,15.0,"Beverages",100.0],["8 saucisses au chou",154.0,14.0,0.8,11.0,"Carbs",100.0]]`);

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
