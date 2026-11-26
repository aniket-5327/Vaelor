import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["8 BACK BACON RASHERS UNSMOKED",255.0,33.5,1.5,12.7,"Carbs",100.0],["8 beignet fourrés au chocolat noisette",428.0,6.8,45.0,24.0,"Snacks",100.0],["8 Beignets Fouree Chocolat",428.0,6.8,45.0,24.0,"Snacks",100.0],["8 beignets fondants",428.0,6.8,45.0,24.0,"Carbs",100.0],["8 beignets fourrés framboise",323.0,5.4,42.0,14.0,"Snacks",100.0],["8 bâtonnets de humus originaux",240.0,6.0,32.0,10.0,"Carbs",100.0],["8 brochettes de dinde",122.0,20.0,0.5,4.4,"Carbs",100.0],["8 Blumen Käse",399.0,0.2,0.5,33.0,"Carbs",20.0],["8 beignets fourrés",328.0,5.3,38.0,17.0,"Carbs",100.0],["8 brioches à tête",385.0,8.3,51.0,17.0,"Carbs",100.0]]`);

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
