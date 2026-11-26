import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Wędliniarnia - Kindziuk",277.0,28.0,2.9,17.0,"Carbs",100.0],["Wędliniarnia - Szynka Marynowana Po Staropolsku",161.0,23.0,0.9,7.3,"Carbs",100.0],["Wüdian - Wildschwein",112.0,19.5,1.0,3.3,"Protein",100.0],["Wędliniarnia - Parówki z filetem z kurczaka",194.0,16.0,1.1,14.0,"Carbs",41.0],["Wędlinarnia - Winerki wieprzowe z cielęciną",283.0,15.0,4.0,23.0,"Beverages",17.0],["Wędliniarnia - Polędwica sopocka",115.0,22.0,1.0,2.5,"Carbs",13.0],["Wędliniarnia - Filet z kurczaka",105.0,22.0,0.8,1.6,"Carbs",14.0],["Wędliniarnia - Parówki z szynki",284.0,14.0,0.7,25.0,"Carbs",40.0],["Wędliniarnia - Porówka z Szynki",274.0,14.0,1.2,24.0,"Carbs",83.0],["Wędlin - Ćwiartka Kurczaka Wędzona",146.0,14.0,1.1,9.5,"Carbs",100.0],["Wędlin - Filet Wędzony Z Kurczaka",109.0,23.0,0.3,1.8,"Carbs",100.0]]`);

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
