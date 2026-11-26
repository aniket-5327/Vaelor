import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["6 pre-sliced everything bagels, everything",277.0,9.6,54.3,3.2,"Beverages",94.0],["6 pains hamburger à l’epautre",200.0,7.0,35.0,3.0,"Fast Food / Rest.",100.0],["6 pre-sliced bagels",247.0,7.4,50.6,1.2,"Beverages",81.0],["6 pains aux raisins les 3 meuniers",292.0,5.7,44.0,11.0,"Snacks",100.0],["6 p-chocolat +6 croissant",348.0,6.0,36.0,20.0,"Carbs",100.0],["6 pains au chocolat bio",402.0,7.9,45.8,20.1,"Snacks",100.0],["6 pizza adonis",339.5,14.8,43.8,10.5,"Fast Food / Rest.",100.0],["6 P'tits Sablés à la vanille boréale",535.7,7.1,60.7,28.6,"Carbs",100.0],["6 panini",266.7,10.0,48.3,4.2,"Carbs",100.0],["6 paupiettes de porc",298.0,16.0,0.5,26.0,"Carbs",100.0],["6 pilons poulet",131.0,20.0,0.5,5.7,"Protein",100.0],["6 paupiettes de porc farcies au foie gras et aux figues",295.0,12.3,5.9,24.5,"Carbs",100.0],["6 Pomme nature/6 Pomme vanille",57.0,0.5,12.0,0.5,"Carbs",100.0],["6 pains au chocolat",400.0,7.9,48.0,19.0,"Snacks",100.0],["6 Pains Au Chocolat Pur Beurre prts ? Cuire",370.0,8.1,36.1,21.0,"Snacks",100.0],["6 paupiettes de veau",286.0,13.0,2.3,25.0,"Fats & Nuts",100.0]]`);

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
