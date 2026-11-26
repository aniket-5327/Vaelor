import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["V8,Campbells - V8 Low Sodium Vegetable Cocktail",20.0,0.8,4.4,0.0,"Beverages",250.0],["V8 - Spicy Hot 100% Vegetable Juice",18.4,0.6,3.7,0.0,"Beverages",100.0],["V8 - Original 100% Vegetable Juice",18.4,0.6,3.7,0.0,"Beverages",163.0],["V8 100% vegetable juice",18.8,0.8,3.8,0.0,"Beverages",240.0],["V8 - Splash berry blend",16.9,0.0,4.2,0.0,"Fruits",236.6],["V8 spicy hot",70.0,3.0,14.0,0.0,"Carbs",100.0],["V8 - Low Sodium Vegetable Juice",18.8,0.8,3.8,0.0,"Beverages",240.0],["V8 - Original vegetable juice",17.6,0.9,3.8,0.0,"Beverages",340.0],["V8 original",60.0,2.0,13.0,0.1,"Carbs",100.0],["V8 - ENERGY Peach Mango",50.0,0.0,12.0,0.0,"Beverages",100.0],["V8 - Pomegranate Blueberry Energy",21.1,0.0,5.1,0.0,"Beverages",236.6],["V8 - Orange Pineapple",21.1,0.0,5.1,0.0,"Beverages",236.6],["V8 - Campbells V8 Vfusion + Energy Strawberry Lemonade",4.2,0.0,0.8,0.0,"Beverages",237.0],["V8 - Energy - Black Cherry",45.0,0.0,11.0,0.0,"Beverages",236.6],["V8 ENERGY - Strawberry Banana",22.0,0.0,5.3,0.0,"Beverages",226.8],["V8 - Deliciously Green 100% Juice",38.0,0.4,8.9,0.0,"Beverages",236.0],["V8 - Sparkling Energy Pomegranate Blueberry",14.7,0.0,3.5,0.0,"Beverages",340.0],["V8 Energy - Watermelon Guava",22.0,0.0,5.3,0.0,"Beverages",100.0],["V8 Blissfully berry",38.0,0.4,9.3,0.0,"Fruits",236.6],["V8 - ENERGY",21.1,0.0,5.1,0.0,"Beverages",100.0],["V8 - Strawberry Lemonade Energy",1.5,0.0,0.0,0.0,"Fruits",341.0],["V8 - Cherry Lime Zero Sugar Energy",2.2,0.0,0.4,0.0,"Carbs",226.8],["V8 Energy Zero Sugar Strawberry Lemonade",2.1,0.0,0.4,0.0,"Fruits",236.6],["V8 - ENERGY Blueberry Raspberry",2.1,0.0,0.4,0.0,"Fruits",236.6],["V8 Energy Yuzu Lemon",21.1,0.0,5.5,0.0,"Carbs",237.0],["V8 - Splash Zero",2.1,0.0,0.4,0.0,"Carbs",240.0],["V8 - Splash Zero Watermelon Burst",2.1,0.0,0.4,0.0,"Beverages",240.0],["V8 Splash Zero - Citrus Punch",2.1,0.0,0.4,0.0,"Carbs",236.6],["V8 - Cocktail Aux Légumes",6.1,0.3,1.3,0.0,"Beverages",340.0],["V8 Original Blend - Cocktail aux Légumes",19.2,0.6,4.5,0.0,"Beverages",156.0],["V8 - Vegetable cocktail",20.0,0.8,4.0,0.0,"Beverages",100.0],["V8 velouté et assaisonné",25.6,0.6,5.8,0.0,"Carbs",100.0],["V8 - Low Sodium V8",20.0,0.8,4.4,0.0,"Beverages",250.0],["V8,Campbell - Vegetable Cocktail with Low Sodium",22.4,0.6,2.9,0.0,"Beverages",156.0]]`);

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
