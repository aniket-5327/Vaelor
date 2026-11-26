import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["VMO - Cranberries",45.5,0.0,10.9,0.0,"Carbs",55.0],["VMI - KXR Pre-Workout Peach Mango Rings",0.0,0.0,0.0,0.0,"Fruits",9.0],["VMI sports - Protolyte Plant Protein vanilla Cake Batter",344.8,69.0,3.4,6.9,"Protein",29.0],["VMI - Pump N'Flow",75.1,0.0,18.8,0.0,"Carbs",53.2],["VMI Protolyte - Dubai Chocolate Whey Protien",304.9,73.2,3.0,1.5,"Protein",32.8],["V-Markt - Jermi Räucherwurst Natur",313.0,21.0,1.0,25.0,"Carbs",100.0]]`);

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
