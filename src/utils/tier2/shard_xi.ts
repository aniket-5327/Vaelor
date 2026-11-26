import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["XII Day Batch Full Sour Pickles",13.3,0.0,4.4,0.0,"Carbs",100.0],["Xianmeilai Food Co. Ltd. - Shrimp Paste",80.0,11.2,7.2,0.8,"Protein",125.0],["Xiang De Zhai - Pâtisserie aux dattes",433.3,6.7,65.0,16.7,"Carbs",60.0],["Xilito Extrait d'écorce de bouleau",402.0,0.0,99.0,0.0,"Carbs",100.0],["Xiang De Zhai Bakery - Red Bean Pastry",377.8,6.7,57.8,13.3,"Carbs",45.0],["Xin Rui - Fish Ball With Meat",300.0,6.0,69.0,0.0,"Protein",100.0],["Xin Rui - Cuttlefish Ball Homestyle",120.0,11.0,18.0,0.5,"Protein",100.0],["Xiu Mai Porc x6 160g",163.0,17.0,16.0,3.1,"Carbs",100.0],["Xipirons encebats",96.0,3.0,5.8,6.2,"Carbs",100.0],["Xilitol oral care",149.0,0.0,62.0,0.0,"Carbs",100.0],["Xistorra - saucisse fine",429.0,15.0,0.5,41.0,"Carbs",100.0],["XISTORRA",361.0,24.0,5.3,27.0,"Carbs",100.0],["XIRITAS DE AVELLANA",518.0,6.3,70.1,23.6,"Carbs",100.0],["Xiu mai aux crevettes",144.0,5.8,23.0,3.0,"Carbs",100.0],["Xiamen - Mines pour sautés et soupes",336.0,11.0,75.0,2.0,"Carbs",100.0],["Xiamen - Sauce huitre",61.0,2.8,12.4,0.0,"Carbs",100.0],["Xiamen - Piment chinois",53.0,1.5,9.5,0.6,"Carbs",100.0],["Xiamen - Sauce char sui",114.4,3.3,3.3,1.6,"Carbs",100.0]]`);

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
