import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["I Yum - Fresh Cold Noodles",131.1,4.2,18.7,4.2,"Fast Food / Rest.",450.0],["Iyo Quiero! - guacamole",140.4,1.8,7.0,12.3,"Beverages",57.0],["iYO Quiero! - Original Guacamole",175.4,1.8,8.8,14.0,"Carbs",57.0],["Iyo Querol - Mashed Avocado",162.0,3.3,10.0,14.0,"Carbs",30.0],["IYO QUIERO - SPICY BEAN DIP",93.8,6.2,15.6,0.0,"Carbs",32.0],["I Yo Quiero! - Creamy Candied Jalapeno Dip",218.8,3.1,21.9,12.5,"Dairy",32.0]]`);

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
