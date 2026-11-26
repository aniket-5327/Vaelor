import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Kæmpe skumfidusre Guanti marshmallow",335.0,4.1,80.0,0.0,"Carbs",100.0],["K'mensec saussisson sec",416.0,28.0,1.7,33.0,"Carbs",100.0],["K'mensec au comté",416.0,28.0,1.7,33.0,"Carbs",100.0],["K'mensec",373.0,28.0,2.9,28.0,"Carbs",100.0],["K-Mama Kitchen - Red Cabbage",53.6,0.0,10.7,0.0,"Carbs",28.0],["Kmuffin",347.0,20.0,12.0,23.0,"Carbs",100.0],["K-Mart - Egg Salad Sandwich",235.7,9.3,29.3,8.6,"Protein",140.0],["Kümmel - Paprikamortadella",269.0,11.5,1.5,24.5,"Carbs",100.0],["Kmart - Chicken Thigh",98.2,19.6,0.0,2.7,"Protein",112.0],["Kümmel - Schinkenzwiebelmettwurst",145.0,18.0,1.2,7.6,"Carbs",100.0],["Kümmel - Currygeschnetzeltes",126.0,11.0,12.0,3.9,"Carbs",100.0],["Kümmel - Hähnchencurry",120.0,12.0,12.0,3.6,"Carbs",100.0],["Kümmel Rahmkäse",361.0,23.0,0.5,30.0,"Carbs",100.0],["Kümmel Rahmkäse - Rahmkäse mit Kümmel",361.0,23.0,0.5,30.0,"Dairy",100.0],["K'mensec au comte",416.0,28.0,1.7,33.0,"Carbs",100.0]]`);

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
