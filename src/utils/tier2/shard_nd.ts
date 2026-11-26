import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["‘Nduja",604.0,5.9,9.6,60.0,"Carbs",100.0],["Nduja & Mozzarella Cappellacci",232.0,8.1,23.7,11.2,"Carbs",100.0],["NdujaUp",257.0,4.3,21.3,16.8,"Carbs",100.0],["'ndulge Greek Yogurt Bars Chocolate Caramel Cookie",210.5,14.3,15.7,14.3,"Dairy",70.0],["ndrr organic - Probiotic Skyr",66.7,11.3,4.0,0.0,"Dairy",150.0],["ndrr organic - Strawberry Probiotic Skyr",72.0,9.6,8.0,0.0,"Dairy",125.0],["Nduja di spilinga",345.7,17.6,0.2,30.5,"Carbs",100.0],["Nduja San Vincenzo",586.0,12.0,2.5,58.0,"Carbs",100.0],["'NDUJA di SPELINGA",531.0,9.2,7.3,51.7,"Carbs",100.0],["'Nduja Piccante",541.0,10.8,1.1,55.2,"Carbs",100.0],["'Nduja di Calabria",632.0,12.5,0.8,64.1,"Carbs",100.0],["Àndouillettes au canard",216.0,17.0,0.6,16.0,"Carbs",100.0],["Nduja di spilanga",531.0,9.2,7.3,51.7,"Carbs",100.0],["Nduja fetta",553.0,9.3,8.9,53.0,"Carbs",100.0],["Nduia",398.3,17.6,0.2,30.5,"Carbs",100.0],["Nduja di spilingq",456.0,20.3,14.8,35.0,"Carbs",100.0],["N’duja tranci",518.0,11.9,1.0,52.0,"Carbs",100.0],["Nduja si spilinga",531.0,9.2,7.3,52.0,"Carbs",100.0],["'Nduia di Spilinga",534.0,9.2,7.3,52.0,"Carbs",100.0],["Ndujia di spilinga",534.0,9.2,7.3,52.0,"Carbs",100.0],["‘Nduja di spilunga",534.0,9.2,7.3,52.0,"Carbs",100.0],["NDauja Di SPILINGA",534.0,9.2,7.3,52.0,"Carbs",100.0],["Ndujetta",480.0,16.0,3.0,44.2,"Carbs",100.0],["Ndujetta calabrese piccante",518.0,13.0,6.5,49.0,"Carbs",100.0]]`);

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
