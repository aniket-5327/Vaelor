import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Kjeldsens - Danish butter cookies",523.0,5.5,62.0,28.0,"Dairy",100.0],["Kjeldsens - Butter cookies",512.0,5.5,64.0,26.0,"Dairy",100.0],["KJ - Chicken And Spinach Dumpling",157.5,10.2,22.0,3.5,"Protein",127.0],["KJ - Steamed Soup Pork Bun",173.2,9.4,21.3,6.3,"Protein",127.0],["Kj foods - Pork & shrimp dumpling",173.2,9.4,22.0,6.3,"Protein",127.0],["KJ 華洪, K.J. Foods - Pork& Chinese Leek Dumpling, Uncooked.",173.0,9.4,22.0,5.5,"Protein",127.0],["KJ - Pork and vegetable dumpling",157.5,8.7,15.7,4.7,"Protein",100.0],["K.J. Foods • Richmond Hill Ontario L4B 1L2 - Chicken & Spinach Dumplings, Uncooked, Keep Frozen",157.5,10.2,22.0,3.5,"Protein",127.0],["Kjörís - Mjúkís Ársins 2025 með Biskví",261.0,3.9,26.8,15.0,"Carbs",100.0],["Kjúklingaálegg",85.0,16.0,3.0,1.0,"Protein",50.0],["KJ Poultry - Sliced Smoked Flavor Turkey Breast",89.3,16.1,1.8,0.0,"Carbs",56.7],["KJ Poultry - Turkey Pastrami",122.8,14.0,5.3,5.3,"Carbs",57.0],["Kjøttpudding spar",239.0,10.0,4.6,20.0,"Carbs",400.0],["Kjøtt/pølser løsvekt - Leberkäse fein",289.0,10.3,1.2,27.0,"Carbs",100.0],["Kjarnafæði - Nautgripagúllas",97.0,21.5,0.0,1.4,"Carbs",100.0]]`);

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
