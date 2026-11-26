import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Rzeżnik - Mięso Mielone z Szynki Wieprzowej",134.0,20.0,1.0,5.5,"Carbs",200.0],["Rzeźnik - Mięso Mielone Z Łopatki Wieprzowej",182.0,18.8,0.2,11.9,"Carbs",50.0],["Rzeźnik - mięso mielone z indyka",141.0,20.0,0.0,6.8,"Carbs",150.0],["Rzeźnik - Mięso z uda indyka",144.0,19.0,0.0,7.0,"Carbs",100.0],["Rzeźnik Lidla - Kiełbasa Biała Surowa",240.0,15.0,0.5,20.0,"Carbs",100.0],["Rzeźnik Lidl, Lidl, Rzeźnik - Ground beef",226.0,19.3,0.0,16.5,"Protein",100.0],["Rzeźnik Lidl - Polski burger wołowy",214.6,19.0,0.7,15.0,"Fast Food / Rest.",220.0],["Rzeźnik - Kurczak z boczkiem wieprzowym wędzonym, w marynacie",134.1,15.0,1.1,7.8,"Carbs",180.0],["Rzeźnik Lidla - Chicken Breast Fillets",112.0,21.8,0.2,1.6,"Protein",100.0],["Rzeźnik - Filet z kurczaka",115.0,21.0,0.0,2.0,"Carbs",100.0],["Rzeźnik Lidl - Schab z tartym chrzanem",124.0,19.0,1.7,4.6,"Carbs",100.0]]`);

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
