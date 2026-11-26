import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["2 duck legs",212.0,15.0,0.1,16.0,"Carbs",100.0],["2 Duchy Organic Free Range Chicken Breasts",154.0,35.2,0.5,1.3,"Protein",100.0],["2 demi-baguettes",250.0,10.3,50.0,1.5,"Carbs",100.0],["2 demi baguette précuite",244.0,7.4,50.0,0.9,"Beverages",100.0],["2 Demi-baguette Céréales & Graines",264.0,7.8,50.0,1.7,"Beverages",100.0],["2 délices de volaille mariné figues et foie gras",227.0,14.0,2.2,18.0,"Carbs",100.0],["2 demi baguettes",249.0,8.7,48.1,1.5,"Beverages",100.0],["2 demi-baguettes Céréales et graines",254.0,7.8,50.0,1.7,"Carbs",100.0]]`);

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
