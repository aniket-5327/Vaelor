import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["HD muscle - HD Preworkout",0.0,0.0,0.0,0.0,"Carbs",8.0],["HD Muscle - Sweet Cream Cold Brew ProHD",367.0,80.4,9.7,0.3,"Dairy",31.1],["HD muscle - Caramel Brownie",360.6,79.3,7.8,1.6,"Carbs",32.2],["HD Muscle - Pro HD - Clear",330.7,74.0,9.4,0.0,"Carbs",31.8],["HD - Pump HD",0.0,0.0,0.0,0.0,"Carbs",34.5],["HD Muscle - Peach EAA HD",0.0,0.0,0.0,0.0,"Carbs",8.1],["HD Muscle - CarbHD Pineapple Breeze",368.2,0.0,90.3,0.0,"Fruits",27.7],["HD - PRO HD Maple Waffles",336.5,79.4,3.2,0.0,"Carbs",31.5],["HD Muscle - Sweet Cream Cold Brew Protein Powder",366.6,80.4,9.6,0.3,"Protein",31.1],["HD - PRO HD Chocolate Peanut Butter",350.3,82.8,4.8,1.3,"Dairy",31.4],["HD - PRO HD",336.5,79.4,3.2,0.0,"Carbs",31.5],["HD8 Hydropro",387.0,79.7,6.7,4.5,"Carbs",100.0],["HDG,Histoires De Glaces - Glace CRÈME FRAÎCHE D'ISIGNY",179.4,3.8,24.4,7.4,"Dairy",100.0],["HDG, Histoires De Glaces - Glace NOUGAT de Montélimar Chabert & Guillot",190.5,4.3,26.0,7.7,"Dairy",100.0],["HDG, Histoires De Glaces - Glace RÉGLISSE Intense",172.9,3.6,26.8,5.7,"Dairy",100.0],["HDG, Histoires De Glaces - Glace RHUM RAISINS, raisins gloden macérés",152.9,4.2,20.3,6.1,"Dairy",100.0],["HDG, Histoires De Glaces - Glace VANILLE MACADAMIA",208.0,4.3,25.2,10.0,"Dairy",100.0],["HDG, Histoires De Glaces - Glace à la VERVEINE DU VELAY",146.5,4.1,17.9,6.5,"Dairy",100.0],["HDG, Histoires De Glaces - Glace CARAMEL BIO",181.2,2.6,24.7,8.0,"Dairy",100.0],["HDC production - cote cuite",194.0,23.0,1.0,11.0,"Carbs",100.0]]`);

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
