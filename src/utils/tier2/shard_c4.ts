import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["C4 - Original twisted limeade",1.1,0.0,0.0,0.0,"Carbs",473.0],["C4 energy",0.0,0.0,0.0,0.0,"Carbs",100.0],["C4 - Reese’s Peanut Butter Protein",348.3,62.2,10.0,6.2,"Protein",40.2],["C4 - ORIGINAL PRE-WORKOUT",76.9,0.0,15.4,0.0,"Carbs",6.5],["C4 Sport Pre-Workout Blue Raspberry",55.6,0.0,11.1,0.0,"Fruits",9.0],["C4 zero sugar",0.0,0.0,0.0,0.0,"Carbs",100.0],["C4 performance energy drink strawberry watermelon ice zero sugar",1.1,0.0,0.0,0.0,"Beverages",473.2],["C4 - PERFORMANCE ENERGY ENERGY DRINK",1.1,0.0,0.0,0.0,"Beverages",473.2],["C4 Ultimate Energy, Teacrine, C4 - Arctic Snow Cone Energy Drink",1.0,0.0,0.0,0.0,"Beverages",100.0],["c4 original",0.0,0.0,0.0,0.0,"Carbs",100.0],["C4 performance energy drink orange slice zero sugar",2.1,0.0,0.0,0.0,"Beverages",473.2],["C4, C4 Energy - Explosive Energy Drink",4.0,0.0,0.0,2.0,"Beverages",500.0],["C4, C4 Energy - C4 Energy zuckerfrei Frozen Bombsicle",3.0,0.0,0.0,0.0,"Beverages",500.0],["C4 Cellulor - Orange slice",4.0,0.0,0.0,0.0,"Beverages",500.0],["C4 ultimate",0.0,0.0,0.0,0.0,"Carbs",100.0],["C4 - Frozen Bombsicle Energy Drink",1.1,0.0,0.0,0.0,"Beverages",473.0],["C4 - Cosmic Rainbow C4 Energy",5.0,0.0,0.0,0.0,"Beverages",100.0],["C4 - Sparkling Cherry Berry Lime Zero Sugar",0.0,0.0,0.0,0.0,"Beverages",354.9],["C4 Energy - ENERGY DRINK",0.0,0.0,0.0,0.0,"Beverages",473.0],["C4 - Energy Drink",0.0,0.0,0.0,0.0,"Beverages",100.0],["C4 Performance Energy Drink",2.1,0.0,0.0,0.0,"Beverages",473.2],["C4 SPORT - Pre-workout Powder",0.0,0.0,0.0,0.0,"Carbs",9.0],["C4Sport - Pre workout",79.4,0.0,7.9,0.0,"Carbs",12.6],["C4 - Energy Drink Orange Slice",1.1,0.0,0.0,0.0,"Beverages",473.0],["C4,Popsicle - Grape Caffeinated Energy Drink",1.1,0.0,0.0,0.0,"Beverages",473.0],["C4,Hawaiian Punch - Fruit Juicy Red Energy Drink",2.1,0.0,0.0,0.0,"Beverages",473.0],["C4 - Pre-workout",114.9,0.0,11.5,0.0,"Carbs",8.7],["C4 Ultimate Shred",49.3,0.0,4.9,0.0,"Carbs",20.3],["C4 Performance Energy",3.2,0.0,0.2,0.0,"Carbs",473.0],["C4 - Bubble Yum Pre Workout",120.5,0.0,12.0,0.0,"Carbs",8.3],["C4 Ultimate Energy Drink",1.1,0.0,0.0,0.0,"Beverages",473.2],["C4 - Whey Protein",376.8,72.5,5.8,5.8,"Protein",34.5],["C4 Sport - Jolly Rancher Green Apple Pre-workout",40.3,0.0,8.1,0.0,"Fruits",12.4],["C4 performance energy drink classic lemonade zero sugar",2.1,0.0,0.0,0.0,"Beverages",473.2],["C4 - Cereal killer",2.1,0.0,0.0,0.0,"Beverages",473.2],["C4 - Mango Fuego",1.0,0.0,0.0,0.0,"Fruits",473.2]]`);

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
