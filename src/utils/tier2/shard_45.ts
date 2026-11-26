import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["4.5\\" hamburger buns",275.0,8.7,52.2,2.9,"Beverages",69.0],["4505 - Jalapeño Cheddar Chicharrones Fried Pork Rinds",571.4,50.0,0.0,42.9,"Protein",14.0],["Молочна мрія - Продукт білково-жирний розсільний «Моцарела» 45% жиру",337.6,28.6,0.0,25.6,"Dairy",100.0],["Звени Гора - Сир «Звени Гора» «Голландський» 45%",321.0,24.0,0.0,25.0,"Dairy",100.0]]`);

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
