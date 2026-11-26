import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["TD's BREW & BBQ - Cherry Chipolte Sauce",166.7,0.0,44.4,0.0,"Snacks",100.0],["TD - Lemon Dill Salmon Cakes",313.1,14.1,10.1,24.2,"Protein",99.0],["TD Wellness - bone broth protein powder",394.7,65.8,13.2,11.5,"Protein",30.4],["TD Wellness - bone broth protein powder CINNAMON ROLL",411.4,63.3,15.8,11.1,"Protein",31.6],["TD Welness Protein Powder",400.0,57.1,17.1,11.4,"Protein",35.0],["Tè da infuso pesca",32.0,0.0,7.9,0.0,"Carbs",100.0]]`);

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
