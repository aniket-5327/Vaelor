import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["X-seed whole wheat flour and cracked wheat blended with flax, pumpkin, white & black sesame and sunflower seeds bread",292.0,10.4,47.9,6.2,"Beverages",48.0],["x - Saumon fumé",197.0,22.0,0.5,12.0,"Protein",100.0],["x - Saumon fumé à l'aneth",197.0,22.0,0.5,12.0,"Protein",100.0],["XS - SPORTS PROTEIN SHAKE RICH CHOCOLATE flavored",52.3,7.7,1.8,1.8,"Protein",325.0],["XS - Sports Protein Bars",403.2,32.3,41.9,12.9,"Protein",62.0],["XS - Grads fed whey",361.1,83.3,2.8,2.8,"Protein",36.0],["XS - Grass-Fed Whey Chocolate Flavored",368.4,78.9,5.3,3.9,"Protein",38.0],["XS - Grass-Fed Whey Protein",361.1,83.3,2.8,2.8,"Protein",36.0],["XS - Grass Fed Whey Chocolate Flavored",368.4,78.9,5.3,3.9,"Protein",38.0],["XS - Grass Fed Whey Vanilla Flavoured",361.1,83.3,2.8,2.8,"Protein",36.0],["XS Protein Crisps Barbeque naturally flavored",428.6,28.6,50.0,14.3,"Protein",100.0],["XS energy drink",4.0,0.0,0.0,0.0,"Beverages",100.0],["xs - Sparkling Energy",10.0,0.0,3.2,0.0,"Carbs",100.0],["XS sparkling energy drink",14.0,0.0,3.2,0.0,"Beverages",100.0],["XS Energy drink Naranja",4.0,0.0,0.0,0.0,"Beverages",100.0],["Xs - Mango Pineapple Guava",14.1,0.0,3.1,0.0,"Fruits",355.0],["XS - Naranja XS energy Drink",4.2,0.6,0.0,0.0,"Beverages",355.0],["XS Energy Drink summit",4.2,0.6,0.0,0.0,"Beverages",355.0],["X - Southern style chicken",198.0,19.4,4.5,11.3,"Protein",180.0]]`);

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
