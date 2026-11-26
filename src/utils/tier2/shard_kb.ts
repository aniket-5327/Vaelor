import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["KBar",440.0,34.0,52.0,9.1,"Carbs",100.0],["Kbread",154.0,9.5,4.0,7.5,"Carbs",100.0],["K-Bio - Dinkelmehl",343.0,13.0,68.0,1.2,"Carbs",100.0],["K - Bacon & Cheddar",520.0,4.0,56.0,32.0,"Carbs",50.0],["Kébab",198.0,10.0,31.0,3.3,"Carbs",100.0],["KBs - Cooked Prawn Skewers in Garlic Marinade",91.8,9.6,0.1,5.0,"Carbs",50.0],["K-Bio - Jengibre",332.0,9.0,72.0,4.0,"Carbs",100.0],["K-Bio - Rinder-Hackfleisch zum Braten",256.0,19.0,0.0,20.0,"Protein",100.0],["K-Bio - Hackfleisch vom Rind und Schwein gemischt, zum Braten",252.0,18.0,0.0,20.0,"Carbs",100.0],["K-Bio - Milchreis",354.0,6.7,79.0,0.9,"Beverages",100.0],["Kbio, K-Bio - Banana",547.0,1.0,70.0,28.0,"Fruits",100.0]]`);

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
