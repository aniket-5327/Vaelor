import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["TXB - Chicken & Cheese Taquito",265.5,10.6,31.0,10.6,"Protein",113.0],["Txb - Chicken Bacon Ranch Sandwich",307.7,10.8,21.5,20.0,"Protein",130.0],["TXA - Cretine Monohydrate",0.0,0.0,0.0,0.0,"Carbs",5.0],["TX Supplements - Enhanced Protein Vanilla Ice Cream",371.4,82.9,8.6,0.0,"Protein",35.0],["Txistorra basque",368.0,18.8,1.6,31.0,"Carbs",100.0],["Txistorra",289.0,14.2,5.4,23.3,"Carbs",100.0],["Txaltxigorri - Magdalenas",423.0,6.2,53.8,20.0,"Carbs",100.0],["Txistorra sous vide",255.0,13.0,4.1,20.7,"Carbs",100.0],["Txistorra la ferme elizaldia - Txistorra",255.0,13.0,4.1,20.7,"Carbs",100.0],["Txix - Twix Xtra",493.3,12.3,64.0,23.7,"Carbs",37.5]]`);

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
