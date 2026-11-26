import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["40 Knots Seafood - Shrimp",75.0,15.7,0.0,0.7,"Protein",140.0],["40 Knots - Tilapia",70.8,13.3,0.0,1.3,"Carbs",113.0],["40 Fathoms Breaded Cod Fillets",205.9,10.8,23.5,7.8,"Carbs",100.0],["40 Fathoms - Breaded Fillets Haddock",210.5,10.5,22.1,9.5,"Carbs",95.0],["40 English breakfast teabags",427.0,12.0,70.0,9.6,"Beverages",100.0],["40 mini-feuilletés",311.0,5.4,32.0,18.0,"Carbs",34.0],["405 - Mehl",348.0,10.0,72.3,1.0,"Carbs",100.0],["40 arrosticini di ovino adulto congelati",178.5,23.5,6.8,6.3,"Carbs",100.0],["400G Penne 5 Legumes Panzani",351.0,13.1,68.0,1.6,"Carbs",100.0],["400G Tomate Cerise Basilic Caserta",32.0,1.4,5.0,0.5,"Carbs",100.0],["40 minis boudins blancs aux cèpes",255.0,12.0,2.0,22.0,"Carbs",100.0],["40 saucisses cocktail",281.0,13.0,1.1,25.0,"Carbs",100.0],["400G 10 Croissants Grand Jury",406.0,8.4,51.0,18.0,"Carbs",100.0],["40 mini paniers feuilletés",260.0,8.8,24.0,14.0,"Carbs",100.0]]`);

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
