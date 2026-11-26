import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Bühler - Puten Bierschinken",263.2,7.9,50.0,2.6,"Carbs",38.0],["Bhadran Moong",533.3,16.7,53.3,26.7,"Carbs",100.0],["Bhavnagri gathiya",600.0,14.0,36.0,44.0,"Carbs",100.0],["Bhusu",580.0,12.0,40.0,42.0,"Carbs",100.0],["Bhakarwadi",533.3,10.0,53.3,30.0,"Carbs",100.0],["BH - Daily greens",32.0,0.4,7.2,0.0,"Beverages",226.8],["BH Vermont - Cheddar Cheese",428.6,25.0,3.6,35.7,"Dairy",28.0],["Báhn Men",303.0,0.0,84.8,3.0,"Carbs",100.0],["BHU foods - Protein Bites",560.0,24.0,24.0,44.0,"Protein",25.0],["Bhojan - Wheat Flour",366.7,13.3,73.3,3.3,"Carbs",30.0],["Bhaji's Kitchen - Grilled Chicken Tikka",157.0,27.7,0.4,5.0,"Protein",100.0],["bhu's - protein brownie",338.5,29.2,29.2,13.8,"Protein",65.0],["BHU Foods - Peppermint Zebra Patties",600.0,5.0,40.0,50.0,"Carbs",20.0],["B. HAPPY - PEANUT BUTTER, HONEY, ALMONDS + GRANOLA",562.5,21.9,31.2,43.8,"Dairy",32.0],["Bhuja - Beer Mix",593.0,23.3,23.3,43.3,"Beverages",30.0],["Bhcf",195.7,15.3,7.8,11.2,"Carbs",100.0],["B happy",20.0,4.4,4.4,0.5,"Carbs",100.0]]`);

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
