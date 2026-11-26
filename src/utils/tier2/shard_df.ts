import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["D’Farm - Queijo tipo vou e sim",206.0,13.0,2.5,16.0,"Carbs",30.0],["DFS Candy Co - Reindeer Droppings",525.0,7.5,57.5,32.5,"Snacks",40.0],["Df mavens - Dairy free frozen desserts",200.0,1.3,25.3,10.7,"Carbs",75.0],["DF Mavens, Fal Foods Usa Inc - Dairy-Free Frozen Dessert, Chocolate Almond Milk Fudge",194.0,3.2,28.0,9.7,"Dairy",93.0],["Défial Normival - Chorizo Doux À Griller",244.0,17.0,0.8,19.0,"Carbs",100.0],["DFM, Milprima, Penny - Die faire Milch 3,5 % Fett",65.0,3.3,4.9,3.6,"Dairy",100.0]]`);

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
