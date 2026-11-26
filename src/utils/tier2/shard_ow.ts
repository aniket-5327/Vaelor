import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Łowicz - Sugar Free Apricot Preserves",142.0,0.5,35.0,0.5,"Carbs",100.0],["Łowicz - Powidła Węgierkowe",209.0,1.1,49.0,0.5,"Carbs",100.0],["Owi goût pêche",23.0,0.0,5.7,0.0,"Carbs",100.0],["Owi mangue melon",23.0,0.0,5.7,0.0,"Beverages",100.0],["Owari",1.0,0.0,0.1,0.1,"Carbs",100.0],["Owl Spoon - Water Keifer",22.0,0.0,5.3,0.0,"Beverages",226.8],["Owyn",180.0,20.0,10.0,7.0,"Carbs",355.0],["Owyn - Dairy Free Protein Shake - Matcha Latte",54.6,6.1,2.4,2.1,"Protein",329.7],["OWYN - No Nut Butter Cup Plant Protein",59.2,9.0,0.8,2.3,"Protein",355.0],["OWYN Elite Pro Plant Protein",63.7,9.7,0.9,2.4,"Protein",329.7],["OWYN - Nutrition Shake",250.0,20.0,30.0,8.0,"Beverages",100.0],["Owyn - Plant Powered Protein Shake",60.6,9.7,1.8,1.8,"Protein",330.0],["Owyn - dairy-free protein shake pumpkin spice flavored",54.5,6.1,2.4,2.1,"Protein",330.0],["OWYN - non-dairy coffee shake",45.1,5.6,0.8,2.0,"Beverages",355.0],["OWYN Pro Elite Sea Salted Caramel",57.6,9.7,0.9,1.8,"Protein",330.0],["OWYN - Double Shot- Caramel Macchiato",45.1,5.6,0.8,2.0,"Beverages",355.0],["OWYN - Double Shot Vanilla Latte",160.0,20.0,3.0,7.0,"Protein",355.0],["Owen - 30 Dairy Free Protein Vanilla Flavored",60.6,9.1,0.9,2.1,"Protein",100.0],["OWYN - Vanilla protein shake",60.7,9.1,0.9,2.1,"Protein",329.7],["OWYN - Plant Protein Zero Sugar",361.4,60.2,10.0,8.0,"Protein",49.8],["Owyn - Plant Protein",361.4,60.2,14.1,7.0,"Protein",49.8],["Owen - High protein nutrition shake vanilla",52.9,7.6,0.9,2.1,"Protein",340.2],["OWYN - dairy-free coffee shake",51.5,6.1,0.9,2.4,"Beverages",330.0],["Owyn - Protein shake",60.6,9.7,1.8,1.8,"Protein",330.0],["OWYN - non-dairy protein shake",50.7,5.6,2.3,2.0,"Protein",355.0],["OWYN - dairy-free protein shake",55.0,6.1,2.7,2.1,"Protein",330.0],["OWYN - Cookie & Creamless",54.5,6.1,2.4,2.1,"Protein",330.0],["OWYN - Pro Elite Dairy-Free Protein Chocolate Flavored",60.6,9.7,0.9,2.1,"Protein",330.0],["OWYN Pro Elite Dairy-Free Protein",60.7,9.7,0.9,2.1,"Protein",329.7],["OWYN - Dairy-Free Protein Zero Sugar Chocolate",56.3,9.0,0.8,2.0,"Protein",355.0],["OWYN - Pro Elite Vanilla Protein Shake",56.3,9.0,0.8,2.0,"Protein",355.0],["OWYN - 32g Plant Protein 0g Sugar Chocolate",63.3,10.1,1.9,1.9,"Protein",316.1],["OWYN - dark chocolate",396.6,56.7,22.7,8.5,"Protein",35.3],["Owyn - Plant-Based Drink - Strawberry Banana",50.7,5.6,2.3,2.0,"Beverages",354.9],["Owen's - Espresso Martini Mix",22.0,0.4,5.3,0.0,"Carbs",226.8],["Łowicz - Sos Boloński",48.0,1.4,7.9,0.9,"Carbs",100.0],["OWYN - Vanilla",200.0,32.0,3.0,7.0,"Carbs",355.0]]`);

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
