import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Psiproto",27.8,6.8,0.1,0.0,"Carbs",100.0],["Psyllium blond",194.0,0.0,0.2,1.1,"Carbs",100.0],["Psst... - Hot dog buns",282.0,7.7,53.9,2.6,"Beverages",39.0],["P.S.W. Inc. - Real Coconut Water With Aloe Vera",18.0,0.0,4.9,0.0,"Beverages",285.0],["P.S.W. Inc. - Real coconut water",28.0,0.0,6.0,0.0,"Beverages",285.0],["Psyllium Husk Powder",191.0,2.5,4.0,0.5,"Carbs",2.0],["Psyllium",50.0,5.0,5.0,0.0,"Beverages",100.0],["Psyllium en poudre",191.0,2.5,4.0,0.5,"Carbs",100.0],["p - Sunflower Seeds",612.9,20.0,23.3,50.0,"Fats & Nuts",100.0],["P.S. Modern Cuisine - Elderflower Pop",32.3,0.0,8.5,0.0,"Beverages",341.0],["Psyllium blond bio",0.0,0.0,0.0,0.0,"Beverages",100.0],["Psyllium husk",370.0,3.4,87.0,0.8,"Carbs",100.0],["P.S. Modern Cuisine - Tropic Thunder",240.0,0.0,56.0,0.0,"Beverages",25.0],["Psychedelic Jaw Breakers",375.0,0.0,92.5,0.2,"Carbs",100.0],["PSU Market - Sweet Iced Tea",36.1,0.0,9.2,0.0,"Beverages",360.0],["Psp - BÁNH PHÒ THUONG HANG",356.0,7.0,80.3,0.8,"Carbs",100.0],["Pèsol extrafi i patata",73.0,3.6,12.0,0.5,"Carbs",100.0],["Pss - SZYNKA TRADYCYJNIE WĘDZONA",127.0,21.0,1.7,4.2,"Carbs",100.0],["Pss - Mintaj Filet Panierowany",226.0,12.7,17.2,11.6,"Carbs",100.0],["Pstrąg",162.0,18.1,0.5,10.0,"Carbs",427.0],["Pstrąg łosowiowy wędzony na gorąco z koprem",212.0,21.0,0.5,14.0,"Carbs",100.0],["Psto 7 mini",269.0,5.1,29.6,14.5,"Carbs",100.0],["P.salut le fondant, Port salut - Port salut pause fondante",319.0,19.0,0.5,27.0,"Dairy",30.0],["Psychisme blond",206.0,5.0,1.2,2.4,"Carbs",100.0],["Pschitt! - Soda aux extraits végétaux Cola",46.5,0.1,11.3,0.1,"Beverages",100.0],["Pschitt! - Limonade",36.0,0.0,9.0,0.0,"Beverages",100.0]]`);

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
