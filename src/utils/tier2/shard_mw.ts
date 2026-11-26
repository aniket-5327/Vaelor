import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Mw Polar - Kipper snacks smoked boneless herring fillets",173.3,14.7,0.0,12.0,"Protein",75.0],["Mw Polar - Sardines In Mustard",141.2,15.3,3.5,7.1,"Carbs",85.0],["MWP - Caseina",500.0,76.7,5.3,2.3,"Carbs",30.0],["M - wafer thin chicken breast",105.0,21.4,0.2,2.0,"Protein",20.0],["MWBrands/Ets Paul Paulet, Petit navire - Filets de maquereaux à la moutarde à l'ancienne",225.0,13.0,2.4,18.0,"Protein",100.0],["MWBrands/Ets Paul Paulet, Petit Navire - Miettes de thon à l'huile de tournesol",255.0,25.2,0.0,17.2,"Fats & Nuts",100.0],["MWBrands/Ets Paul Paulet, Petit navire - Thon entier au naturel",109.0,25.0,0.0,1.0,"Protein",100.0],["MWBrands/Ets Paul Paulet, Petit Navire - Thon entier au naturel Albacore",109.0,25.0,0.0,1.0,"Protein",100.0]]`);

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
