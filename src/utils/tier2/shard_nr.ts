import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Nórdica Smooth Blueberry açai",100.0,10.0,10.0,1.5,"Fruits",100.0],["Nrg",0.0,0.0,0.0,0.0,"Carbs",100.0],["nürri - chocolate milk shake",150.0,30.0,3.0,2.5,"Protein",325.3],["Nürnberger-Wein-Kellerei - Organic bouillon powder",87.0,0.1,8.6,0.1,"Beverages",100.0],["Nürnberger Rostbratwürste",349.0,14.2,1.0,32.0,"Carbs",100.0],["nürnberger",391.0,7.7,60.9,12.1,"Carbs",100.0],["Nürnberger Oblatenlebkuchen",392.0,7.3,58.9,13.1,"Carbs",100.0],["NRW Rahmkäse Bockshornklee",387.0,24.0,0.1,33.0,"Dairy",100.0],["Nrstle - Lc1 con probiotico",71.0,2.3,13.0,0.8,"Carbs",100.0]]`);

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
