import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["4 fromages",366.7,23.3,3.3,30.0,"Carbs",100.0],["4 filets de sole mer du nord",82.0,17.5,0.3,1.4,"Protein",100.0],["4 Free Range British Chicken Breast Fillets",154.0,35.2,0.5,1.3,"Protein",100.0],["4 Free Range British Chicken Thights",229.0,22.7,0.0,15.3,"Protein",100.0],["4 fruits rouges",246.0,0.0,60.0,0.1,"Fruits",100.0],["4 financiers",533.0,8.6,47.0,34.0,"Carbs",100.0],["4 frucht",42.0,0.5,9.7,0.5,"Carbs",100.0],["4 filets de hareng doux",167.0,18.0,0.5,10.0,"Protein",100.0],["4 fruits pêche poire pomme brisure de bigarrraux",65.0,0.3,15.0,2.0,"Fruits",100.0],["4 feullete au saumon crevette",270.0,7.5,22.8,16.3,"Carbs",100.0],["4 feuilletes bolognaise",244.0,4.7,26.0,13.0,"Carbs",100.0],["4 fondants de courgette",175.0,3.0,8.0,14.0,"Carbs",100.0]]`);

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
