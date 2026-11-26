import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["U - 2 filets de poulet blanc",104.0,23.0,0.0,1.3,"Protein",100.0],["U - 2 filet de Poulet blanc",104.0,23.0,0.0,1.3,"Protein",100.0],["U - 2 cuisses de poulet blanc",198.0,18.0,0.0,14.0,"Protein",100.0],["U - 2 escalopes extra fines de poulet jaune",104.0,23.0,0.0,1.3,"Protein",100.0],["U - 2 escalopes de dinde",110.0,25.0,0.2,1.0,"Carbs",100.0],["U2 - Coppiette",237.0,51.0,1.0,3.0,"Carbs",100.0],["U - 2X110G Souffle Au Fromage Stalaven",287.0,10.5,17.0,20.0,"Carbs",100.0],["U - 2 biftecks hachés maxi-tendres Charolais",240.0,32.1,0.0,12.4,"Protein",100.0],["U - 2 Croque-monsieur Gratinés, Poids Total 260 Grammes, Marque U",196.0,7.8,23.0,7.7,"Dairy",100.0],["U - 20 Crêpes jambon fromage",155.1,6.8,17.8,6.1,"Dairy",50.0],["U - 20 moyens oeufs datés du jour de ponte",141.0,12.0,0.7,9.9,"Protein",100.0]]`);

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
