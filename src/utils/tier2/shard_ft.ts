import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Føtex - Jordbærtærte",256.0,2.6,27.0,15.0,"Carbs",100.0],["Fête Salted Caramel Crunch",296.0,4.0,30.4,18.4,"Carbs",100.0],["Fêta grecque",282.0,16.0,0.2,24.2,"Carbs",100.0],["Fêta crémeuse",213.0,7.7,4.0,18.0,"Dairy",100.0],["Fût Budweiser",45.0,0.4,2.9,0.0,"Carbs",250.0],["Ftrecal - Fromage à déguster",329.0,20.0,1.0,27.0,"Carbs",100.0],["FTRECAL - Raclette aux poivres au lait pasteurisé",360.0,25.5,1.0,28.0,"Dairy",100.0],["FT Recal - Brie au Lait Pasteurisé",375.0,18.0,1.0,33.0,"Dairy",100.0],["Ftrecal, Sans marque - Emmental thermisé (31 % MG)",388.0,28.0,3.0,29.0,"Dairy",100.0],["FTRecal, Sans marque - Brie",466.0,18.0,1.0,33.0,"Dairy",100.0],["FTRECAL, Munster - Munster de mon village",330.0,20.0,1.0,27.0,"Dairy",100.0],["FTRECAL - Munster",330.0,20.0,1.0,27.0,"Dairy",100.0]]`);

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
