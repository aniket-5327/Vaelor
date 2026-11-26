import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Uwajimaya - Singapore Noodles With Bbq Pork And Shrimp",109.0,2.6,20.5,1.3,"Protein",156.0],["Uwajimaya - Lemongrass Chicken",131.0,17.9,6.0,4.2,"Protein",84.0],["Uwajimaya - Lemongrass Pork",223.5,27.1,11.8,7.1,"Protein",85.0],["Uwajimaya - Ajitama. Soy Marinated Soft Boiled Eggs",150.0,12.5,5.0,8.8,"Protein",40.0],["Uwajimaya - Shrimp And Crab Roll",126.0,3.1,16.5,4.7,"Protein",127.0],["Uwajimaya - Spicy Tuna Roll",228.3,18.9,20.5,8.7,"Protein",127.0],["U - Wraps de blé souples x6 370g",326.0,9.4,55.0,7.3,"Beverages",62.0],["U - Wraps blé",202.0,5.8,34.0,4.5,"Beverages",62.0],["U - Wraps jambon crudités",210.8,8.5,25.2,7.6,"Fast Food / Rest.",100.0],["U - Wok Thaï à la dinde et nouilles",119.0,7.5,10.0,4.7,"Carbs",300.0],["U - Wraps multigrains - X6 370g",313.0,8.7,52.0,7.0,"Beverages",60.0]]`);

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
