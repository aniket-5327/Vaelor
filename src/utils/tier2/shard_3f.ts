import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["3Fit - B Fit Lait frappé a teneur élevée en protéines Vanille",65.2,7.4,6.7,1.0,"Protein",460.0],["3 filets de poulet jaune",113.0,23.0,0.1,2.3,"Protein",100.0],["3 fromages",346.0,26.0,2.0,26.0,"Carbs",100.0],["3 filets de poulet",104.0,23.0,0.0,1.3,"Protein",100.0],["3 filets de poulet blanc",104.0,23.0,0.0,1.3,"Protein",100.0],["3 filets de poulets jaune",104.0,23.0,0.0,1.3,"Protein",100.0],["3 filets de maquereau fumés poivre",305.0,21.0,2.0,24.0,"Protein",100.0],["3 Fois Par Jour - Key Lime Pie",323.9,5.6,38.0,16.9,"Carbs",71.0],["3 Fois Par Jour - Gateau au fromage, au yogourt et aux framboises",278.5,5.1,27.8,16.5,"Beverages",79.0],["3 Farm Daughters - PREBIOTIC FIBER PENNE BRONZE CUT",418.6,14.3,71.4,1.8,"Beverages",56.0],["3 Farm Daughters - High Fiber Fettuccine",321.4,14.3,71.4,1.8,"Carbs",56.0],["3Fish - Raw Black Tiger Shrimp",60.0,14.0,0.0,0.3,"Protein",100.0],["3Fish - Shrimp ball’s",160.0,12.0,10.0,8.0,"Protein",100.0],["3Fish - Snakehead Fish Fillet",110.0,11.0,7.0,4.5,"Protein",100.0],["3Fish - Golden Threadfin Bream Fish Cubes",230.0,9.0,16.0,14.0,"Protein",100.0],["3Fish - Marinated Asian Seabass",92.0,16.0,0.0,3.0,"Protein",50.0],["3Fish - Frozen Asian Seabass Butterfly",92.0,16.0,0.0,3.0,"Protein",50.0],["3 filets de maquereau",305.0,21.0,2.0,24.0,"Protein",100.0],["3 filets de maquereau fumes poivre",305.0,21.0,2.0,24.0,"Protein",100.0],["3 filets de maquereaux fumés poivre",305.0,21.0,2.0,24.0,"Protein",100.0],["3 filets de canard",166.0,19.0,0.5,10.0,"Carbs",100.0],["3 fruits caramelises",562.0,15.0,36.0,38.0,"Fruits",100.0],["3 fromages pour raclette",350.0,38.0,0.8,27.0,"Carbs",100.0]]`);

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
