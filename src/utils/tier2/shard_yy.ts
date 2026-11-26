import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Y & Y - Peeled Soy Beans",130.0,11.0,20.8,6.0,"Beverages",100.0],["Y&Y - LONGKOU VERMICELLI / VERMICELLES",341.2,0.4,85.9,0.0,"Carbs",100.0],["Y&Y - Longlife Egg Noodle",364.7,12.9,67.1,3.5,"Protein",85.0],["Y&Y - Nouilles chinoises",364.7,12.9,67.1,3.5,"Carbs",85.0],["Y&Y Brand - Rice Stick",350.0,7.5,77.5,0.6,"Carbs",100.0],["Y&Y - Rice Stick Nouilles de Riz",344.4,7.8,77.8,1.1,"Carbs",90.0],["Y&Y Brand - Rice Paper",70.0,0.2,17.0,0.0,"Beverages",100.0],["Y & Y Brand,Young & Young Trading - Brown Rice Vermicelli",380.0,8.0,80.0,2.0,"Beverages",100.0],["Y & Y - Baby Corn Pieces",23.5,1.2,4.7,0.0,"Carbs",85.0],["Y&Y - Canned Bamboo Shoots",20.0,1.3,2.7,0.0,"Carbs",75.0],["Y&Y - Thai White Glutinous Rice",346.9,6.1,79.6,0.0,"Carbs",49.0],["Y&Y - Rice Stick Noodles",344.4,7.8,77.8,1.1,"Fast Food / Rest.",90.0],["Yypik - Pitted Dates",275.0,2.5,75.0,0.0,"Carbs",40.0]]`);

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
