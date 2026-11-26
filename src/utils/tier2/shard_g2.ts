import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["G2 - PUNCH AUX FRUITS",50.0,0.0,12.0,0.0,"Fruits",591.0],["G2 - Boisson G2 raison",8.5,0.0,2.3,0.0,"Beverages",100.0],["G2 boisson désaltérante - bleuet grenade",8.5,0.0,2.3,0.0,"Beverages",100.0],["G2g - Almond coconut protein bar",428.6,25.7,34.3,22.9,"Protein",70.0],["G20 - Comté",431.0,27.0,2.0,35.0,"Dairy",100.0],["G2G - PROTEIN BAR PEANUT BUTTER CHOCOLATE CHIP",428.6,25.7,34.3,22.9,"Protein",70.0],["G2G - Protein Bar Peanut Butter and Jelly",405.4,25.7,35.7,20.0,"Protein",70.0],["G2G - PROTEIN BAR",428.6,25.7,34.3,22.9,"Protein",70.0]]`);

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
