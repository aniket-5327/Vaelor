import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["2 mushroom burgers",209.0,11.0,10.0,12.9,"Fast Food / Rest.",100.0],["2% Milk",52.0,3.6,5.2,2.0,"Dairy",100.0],["2% M. F. Partly Skimmed Milk",52.0,3.6,4.8,2.0,"Dairy",100.0],["2% milkfat, pineapple lowfat yogurt",93.0,9.3,11.3,1.3,"Dairy",150.0],["2 millefeuilles",212.0,3.6,31.0,7.9,"Snacks",100.0],["2 mochis Yuzu",293.0,1.7,49.3,9.8,"Carbs",100.0],["2 macarons gourmands",467.0,9.0,52.0,24.0,"Carbs",100.0],["2 minute MUG cake chokolate",383.0,4.9,86.9,1.7,"Fats & Nuts",100.0],["2 Macarons brownie & Caramel",449.0,8.6,44.0,26.0,"Carbs",100.0],["2, mein veggie tag - vegane Gemüsebällchen",166.0,6.1,18.1,6.6,"Protein",100.0],["2 magrets de canard en tournedos",318.0,17.0,1.7,27.0,"Carbs",100.0],["2 magrets au naturel",308.0,23.7,0.2,23.6,"Carbs",100.0],["2 Maxi beignets fourrés framboise",329.0,5.6,44.0,14.0,"Snacks",100.0]]`);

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
