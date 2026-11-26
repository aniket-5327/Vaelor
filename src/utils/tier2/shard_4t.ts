import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["4teens pocket",467.0,6.4,69.2,17.4,"Carbs",100.0],["4 tranches de jambon",137.0,19.8,0.7,6.2,"Carbs",100.0],["4 torsades au chocolat",300.0,6.2,49.0,8.4,"Carbs",100.0],["4 tranches de poitrine fumees",296.0,17.0,0.5,25.1,"Carbs",100.0],["4 tranches de poitrine fumée au bois de hêtre",296.0,17.0,0.5,25.1,"Carbs",100.0],["4 tranches de truite",169.0,21.8,0.0,9.1,"Carbs",100.0],["4 tartelettes",388.0,4.3,47.0,20.0,"Carbs",100.0],["4 triple Belgian chocolate cookies",459.0,5.6,61.0,20.8,"Snacks",100.0],["4 triple chocolate Muffins",419.0,5.6,48.1,22.1,"Snacks",100.0],["4 Torsades pepites chocolat",341.0,6.2,44.0,15.0,"Carbs",100.0],["4 turkey fillets",104.0,17.1,4.2,1.7,"Carbs",100.0],["4th & Heart - Ghee Original Recipe",923.1,0.0,0.0,100.0,"Fats & Nuts",13.0],["4th & Heart - Ghee Clarified Butter",923.1,0.0,0.0,100.0,"Fats & Nuts",13.0],["4 Toastbrötchen, Roggenmisch",220.0,8.9,43.0,0.8,"Carbs",100.0],["4 tranches de jambon sec 9 mois",277.0,37.9,9.6,18.0,"Carbs",100.0],["4 tranches de jambon de paris",124.0,22.0,0.7,2.7,"Carbs",100.0],["4 Tripoux d'Auvergne",78.0,13.0,0.7,2.8,"Carbs",100.0]]`);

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
