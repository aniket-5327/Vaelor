import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Kpiadella",332.0,18.0,6.0,20.0,"Carbs",100.0],["K Piadella",332.0,18.0,6.0,20.0,"Carbs",100.0],["Kpro",323.0,77.0,0.8,1.3,"Carbs",100.0],["Kplumcake",367.0,24.0,26.0,24.0,"Carbs",100.0],["K - Porkkana punajuuti",207.0,7.2,37.0,2.4,"Protein",100.0],["KP Snacks - NIK NAKS RIB 'N' SAUCY FLAVOUR",170.0,1.9,16.0,11.0,"Snacks",30.0],["K Pour Katrine - Gateau Franboise Lyme",336.0,6.4,30.4,20.8,"Beverages",125.0],["kpetites galettes au blé noir",419.0,4.8,54.6,19.4,"Carbs",100.0],["K Purland - Kasseler Lachs",106.0,21.4,0.5,2.0,"Carbs",100.0]]`);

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
