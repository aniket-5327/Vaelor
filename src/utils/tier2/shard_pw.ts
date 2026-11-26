import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["p - Whole Kernel Golden Sweet Corn",64.0,0.8,11.2,0.8,"Beverages",125.0],["PWL - Isogold Whey Protein Isolate Shake Iced Mocha Cappuccino Flavour",375.0,84.4,6.2,3.1,"Protein",32.0],["Pwr4all - Chocolate Peanut Butter Protein Bar",378.4,31.1,36.5,16.2,"Protein",74.0],["PWDR4ALL - COFFEE FLAVOUR",100.0,23.0,0.3,0.2,"Beverages",30.0],["PWR4ALL - Chocolate Almond Butter Protein Bar",391.9,29.7,36.5,17.6,"Protein",74.0],["Pwr4all - Almond Butter And Chocolate Bar",391.9,29.7,36.5,17.6,"Dairy",74.0],["PWDRS - Snooze Pwdr",237.2,24.6,49.2,0.0,"Carbs",8.1],["Pwrfuel - Strength",342.9,8.6,65.7,5.7,"Carbs",35.0],["PW - Café protéine",396.7,70.0,16.3,5.3,"Carbs",30.0]]`);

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
