import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["3 Musketeers",425.5,2.1,76.6,12.8,"Carbs",100.0],["3 Musketeers Bar",444.4,1.9,77.8,13.0,"Carbs",100.0],["3 meuniers",246.0,4.0,46.0,2.1,"Carbs",100.0],["3 Meuniers, E.Leclerc - Pain 3 Meuniers",256.0,8.6,52.0,0.9,"Beverages",100.0],["3 Meuniers - Bg bio graines 3 meuniers",211.0,6.8,43.0,1.0,"Carbs",100.0],["3-Minute Ramen Noodles",349.2,12.7,73.0,1.6,"Fast Food / Rest.",100.0],["3 Minute Old Fashioned Oats",375.0,12.5,70.0,6.2,"Fats & Nuts",100.0],["3 Mien - Coconut water",16.7,0.0,4.2,0.0,"Beverages",240.0],["3 MIEN - Pho Artificial Beef Flavor Broth",17.4,0.5,2.7,0.5,"Protein",184.0],["3 Mien - Rice Paper",340.0,1.5,85.0,0.0,"Carbs",100.0],["3mien - funmix",520.0,18.0,49.0,28.0,"Carbs",100.0],["3 Mien - Peanut Pops with Coffee",520.0,14.0,50.0,33.0,"Beverages",100.0],["3 Mien - Vietnamese Pho Chicken Flavored Noodle Soup",366.2,7.0,73.2,4.2,"Protein",71.0],["3 mini préfous fromager",347.0,7.9,35.0,19.0,"Snacks",100.0],["3 Meuniers - Chausson aux pommes",292.0,3.8,31.0,16.0,"Snacks",100.0],["3 mini préfous",346.0,6.7,36.0,19.0,"Snacks",100.0]]`);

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
