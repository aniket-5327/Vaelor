import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Nxt level - Body toner",333.0,31.5,30.5,11.3,"Carbs",35.0],["Nxt Level - Protéines Shake",144.0,25.0,9.6,0.5,"Beverages",330.0],["NXT Nutrition - Fruit Pastilles Beef Protein Isolate",366.7,90.0,0.9,0.0,"Protein",30.0],["NXT - Beef Protien Orange",366.7,90.0,0.9,0.0,"Protein",30.0],["NXT - White Chocolate Protein",376.7,75.0,8.0,5.0,"Protein",30.0],["NXT Nutrition - Kiwi Lime Beef Protein Isolate",366.7,90.0,0.9,0.0,"Protein",30.0],["NXT Nutrition - Green Apple Beef Protein Isolate",366.7,90.0,0.9,0.0,"Protein",30.0],["NXT nutrition - Cola Beef Protein Isolate",366.7,90.0,0.9,0.0,"Protein",30.0],["NXT Nutrition - Fruit Burst Flavour Beef Protein Isolate",366.7,90.0,0.9,0.0,"Protein",30.0],["NXT Nutrition - Ice Blast Beef Protein Isolate",366.7,90.0,0.9,0.0,"Protein",30.0],["Nxt Nutrition - Beef Protein Isolate",366.7,90.0,0.9,0.0,"Protein",30.0],["Nxt - Brilliantly Biscuity",377.5,75.0,7.9,5.1,"Snacks",100.0],["NXT Nutrition - Strawberry& Lime Beef Protein Isolate",367.8,90.0,0.9,0.0,"Protein",30.0]]`);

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
