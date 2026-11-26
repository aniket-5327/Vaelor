import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["J.C. Rivers - Black Pepper Wild Boar Jerky",246.4,46.4,14.3,1.8,"Carbs",28.0],["J.C. Potter - Hot Link Sausage",285.7,11.0,5.5,25.3,"Carbs",91.0],["Jcoco - Dark Chocolate Flight",535.7,7.1,60.7,30.4,"Snacks",28.0],["Jcoco - Orange Blossom Espresso Bar",535.7,7.1,60.7,28.6,"Fruits",28.0],["Jcoco - Brown Butter Cardamom Pecan",607.1,7.1,46.4,42.9,"Dairy",28.0],["J. Charles - SEA SALT CARAMEL MALLOWS HAVSSALT KARAMELL MALLOWS",395.0,4.7,65.3,14.5,"Carbs",35.0],["J Charles Chocolatier - Sea Salt Caramel Mallows",394.3,5.7,67.7,12.3,"Carbs",35.0,11.7],["J Charles (Costco) - Churro Fudge",417.8,1.8,66.0,16.4,"Carbs",45.0,15.0],["JC Cattle Co - Honey Garlic Pepperette",229.7,16.2,2.7,17.6,"Carbs",74.0],["J.C.David, JC David, jcdavid - Pavé de haddock",79.0,18.0,0.5,0.6,"Protein",100.0],["JC’s - Natural protein mix",614.0,20.0,9.8,52.5,"Protein",5.0],["JC - Japanese Miso Dressing",300.0,3.3,20.0,23.3,"Carbs",30.0],["JC's Hot - Apricot Pepper Jelly",300.0,0.0,73.3,0.0,"Carbs",15.0],["Jācek Chocolate Couture - The Whiskey 70% Dark Chocolate",600.0,8.6,42.9,45.7,"Snacks",35.0],["Jäckle - Heublumenkäse",395.0,26.4,0.0,32.1,"Carbs",100.0],["J.C.DAVID, JC DAVID, jcdavid - Oeufs de cabillaud fumés",131.0,26.0,1.3,2.6,"Protein",100.0],["J Carrel - Jambon de pays fumé tranché",202.0,26.7,0.5,10.4,"Carbs",100.0]]`);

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
