import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["5 Star Formula - BCAA Hydrate",82.3,0.0,21.7,0.0,"Carbs",9.2],["5 star bites",250.0,20.0,10.0,10.0,"Carbs",100.0],["5star bars",260.0,18.0,32.0,6.8,"Carbs",90.0],["5star - Brownie Protein Bar",288.9,20.0,35.6,7.6,"Protein",45.0],["5star 4mule",260.0,18.0,32.0,6.8,"Carbs",90.0],["5 star white bread",158.0,6.8,23.9,1.8,"Carbs",71.0],["5 Seed butter",625.0,18.8,25.0,50.0,"Dairy",100.0],["5 Spighe - Cornetti Dolci",415.0,9.4,47.6,20.5,"Carbs",60.0],["5 saucisses fumées",229.0,17.0,0.0,18.0,"Carbs",100.0],["5 saucisses nature de volaille bio",136.0,19.0,0.7,6.2,"Carbs",100.0],["5 saucisses herbes de volaille bio",132.0,19.0,0.5,5.8,"Carbs",100.0],["5 saucisses herbes de volailles bio",132.0,19.0,0.5,5.8,"Carbs",100.0],["5 saucisses cuites fumées",211.6,12.0,0.4,18.0,"Carbs",100.0],["5 shots",43.0,0.0,9.8,0.0,"Carbs",100.0]]`);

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
