import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["2 escalopes de Dinde Marine à la milanaise",125.0,22.0,6.5,1.2,"Carbs",100.0],["2 esclopes fines de dinde fermiere de loue",1.0,1.0,1.0,1.0,"Carbs",100.0],["2 Escalopes de Dinde fermière élevée en plein air",108.0,25.0,0.0,6.5,"Carbs",100.0],["2 escalopes fines de dinde fermière",135.0,19.0,0.0,6.5,"Carbs",100.0],["2 Escalopes extra fines de poulet jaune",104.0,23.0,0.0,1.3,"Protein",100.0],["2 escalopes de dinde extra tendres marinées crues",107.0,23.0,0.7,1.2,"Carbs",100.0],["2 escalopes de veau",110.0,21.0,0.6,2.6,"Carbs",100.0],["2 entrecôtes intensément persillées",229.0,19.0,0.0,17.0,"Carbs",100.0],["2 Entrecôtes",229.0,19.0,0.0,17.0,"Protein",100.0],["2ecler+2 millefeulle",208.0,2.2,36.0,6.3,"Carbs",100.0],["2 Eclairs chocolat",243.0,4.9,30.0,11.0,"Snacks",100.0],["2 Escalopes de dinde",101.0,24.0,0.5,0.5,"Carbs",100.0],["2 escalopes de dinde cordon bleu",154.0,18.0,12.0,3.8,"Carbs",100.0],["2 escalopes extra fines Poulet",110.0,24.0,0.5,1.5,"Protein",100.0],["2 escalopes extra fines",105.0,25.0,0.5,0.5,"Carbs",100.0],["2 escalopes extra fines dinde",105.0,25.0,0.5,0.5,"Carbs",100.0],["2 escalopes extra fines Dindes",105.0,25.0,0.5,0.5,"Carbs",100.0],["2 Entremets chocolat",368.0,4.1,37.0,22.0,"Carbs",100.0],["2 escalope de din",105.0,24.0,0.0,1.0,"Carbs",100.0],["2 escalopes à la milanaise",122.0,22.7,6.3,0.7,"Carbs",100.0],["2 entremets 2 tartelettes",270.0,2.2,38.0,12.0,"Carbs",100.0],["2 eclaires",250.0,4.4,32.0,11.0,"Carbs",100.0]]`);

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
