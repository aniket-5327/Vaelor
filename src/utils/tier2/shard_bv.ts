import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["B'VREAJ",241.0,7.1,35.0,7.4,"Carbs",100.0],["BVitas Pink Guava Juice Drink",64.0,0.0,16.0,0.0,"Beverages",250.0],["BVB - Osterhase",514.0,5.1,57.0,29.0,"Carbs",85.0],["Bvba Geal, Lidl, chef select - Crêpes biologiques",269.0,6.1,35.4,11.2,"Carbs",100.0],["BV.W - Jamón Serrano",232.0,30.0,1.0,12.0,"Carbs",25.0],["B.v.W. - Bauchspeck",231.0,19.0,0.9,17.0,"Carbs",100.0],["BVW - Pfeffer Schinken",102.0,20.0,1.0,2.0,"Carbs",100.0],["BVW - Pfeffer-Schinkenbraten",102.0,20.0,1.0,2.0,"Carbs",100.0],["BVM - Gourmet Schinken Mild Geräuchert",139.0,27.0,1.0,3.0,"Carbs",100.0],["BVW - Gourmet Schinken",139.0,27.0,1.0,3.0,"Carbs",100.0],["BvW - Schwarzwälder Schinken",226.0,24.0,0.8,14.0,"Carbs",100.0],["Bv.W Fleischwaren - Serrano Schinken",232.0,30.0,1.0,12.0,"Carbs",100.0],["BVW - Serrano",232.0,30.0,1.0,12.0,"Carbs",100.0]]`);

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
