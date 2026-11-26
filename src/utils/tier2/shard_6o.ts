import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["6 Oeufs",70.0,5.0,1.0,4.5,"Protein",100.0],["6 organic eggs. Mixed sizes",131.0,12.6,0.1,9.0,"Protein",100.0],["6 Oeufs frais",140.0,12.7,0.3,9.8,"Protein",100.0],["6 oeufs frais élevés en plein air",141.0,12.0,0.7,10.0,"Protein",100.0],["6 oeufs des poules élevées en plein air",156.0,13.1,0.6,11.2,"Protein",100.0],["6 oeufs bio",146.0,13.0,1.0,10.0,"Protein",100.0],["6 oeufs Bio boites compostable",145.0,12.4,0.7,10.5,"Protein",100.0],["6 oeuf plein air",140.0,12.7,0.3,9.8,"Protein",100.0],["6 oeufs bio de poules elevees en plein air",140.0,12.7,0.3,9.8,"Protein",100.0],["6 oeufs de poule plein air",140.0,12.7,0.3,9.8,"Carbs",100.0]]`);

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
