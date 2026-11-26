import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["6 sliced bagels",269.0,9.6,53.9,1.4,"Beverages",104.0],["6 sliced sweet sandwich rolls",282.0,8.4,52.1,3.5,"Beverages",71.0],["6 sliced english muffins",246.0,7.7,46.1,3.1,"Beverages",65.0],["6 suisses aux pépites chocolat",418.0,6.2,61.0,16.0,"Carbs",100.0],["6 shortcrust mince pies",324.9,5.1,63.7,4.7,"Carbs",100.0],["6 Scotch Pancakes",269.0,6.1,49.0,5.2,"Carbs",100.0],["6 strudel vlassici",364.0,5.2,71.9,5.4,"Carbs",100.0],["6 Strudel classici",356.0,4.3,69.7,5.9,"Carbs",100.0],["6 Strudel mirtilli Rossi",358.0,4.6,70.3,5.7,"Carbs",100.0],["6 strudel integrali - mirtilli rossi",362.0,4.5,67.8,7.1,"Carbs",100.0],["6 Seeded Buger Buns",250.3,7.8,50.0,3.3,"Fats & Nuts",100.0],["6 saveloys",223.0,11.0,16.0,12.7,"Carbs",100.0],["6 samoussas",240.0,9.4,23.0,12.0,"Carbs",100.0],["6 saucisses supérieures fumées crues à cuir",246.0,20.0,1.0,18.0,"Carbs",100.0],["6 saucisses supérieures fumées à cuire",255.0,20.0,1.0,19.0,"Carbs",100.0],["6 SAUCISSES VIENNOISES fumées",236.0,13.0,1.0,20.0,"Carbs",100.0],["6 suisses aux pepites de chocolat",423.0,7.3,54.0,19.0,"Carbs",100.0],["6 saucisses",244.0,11.0,0.6,22.0,"Carbs",100.0],["6 Samossas aux légumes sauce aigre douce",196.0,3.3,29.0,6.9,"Vegetables",100.0]]`);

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
