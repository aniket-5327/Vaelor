import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["HCF - Aceitunas Deshuesadas",175.0,1.0,0.0,19.0,"Protein",100.0],["HCF Texas Spring Water",0.0,0.0,0.0,0.0,"Beverages",100.0],["H&C Bakery Inc. - Club 6 Rolls",292.0,9.2,56.9,3.1,"Beverages",65.0],["H&C Bakery Inc. - Rolls",271.0,9.4,52.1,3.1,"Beverages",96.0],["HC The Smart Choice - Fudge Bars",118.4,5.3,23.7,1.3,"Dairy",76.0],["HC The Smart Choice - Organic Fudge Bars",142.9,4.3,27.1,1.4,"Carbs",70.0],["HC The Smart Choice - FUDGE BAR",112.5,5.3,23.7,1.3,"Dairy",76.0],["HCF - Salchicha Ahumada Polaca",160.0,18.0,3.0,8.0,"Carbs",100.0],["HCF - Eggs - Large",152.4,12.4,1.0,10.5,"Protein",105.0],["HC Concept Schoko",393.0,39.0,19.0,11.0,"Carbs",100.0],["HC-Balance",4.0,0.1,0.0,0.4,"Carbs",100.0],["Hc Concept Müsli",375.0,48.2,14.2,10.4,"Carbs",100.0],["Hâchés de bœuf pour burger",112.0,16.0,3.0,5.0,"Fast Food / Rest.",100.0]]`);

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
