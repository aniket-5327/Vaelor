import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Lwin Family - Nagano special combo",149.1,12.9,19.3,2.0,"Carbs",342.0],["Lwin Family - Outer Banks Roll",131.8,7.7,16.3,4.3,"Carbs",349.0],["Lwh Family Co., LLc - Special Cooked Combo",141.6,4.1,19.4,5.3,"Carbs",438.0],["Lwin Family Co- LLC - Spicy Salmon Roll",95.1,5.2,11.8,2.9,"Protein",347.0],["Lwin Family Co - Classic Hawaiian Poke Bowl",96.8,6.1,14.6,1.4,"Carbs",444.0],["Lwin Family Co- LLC - Crunchy Krab Sushi Burrito",165.1,4.0,21.2,7.0,"Fast Food / Rest.",430.0],["Lwin Family Co - Garden spring roll starter",142.3,1.5,23.2,5.6,"Carbs",267.0],["Lwin Family Co, LLC - Chef special poke bowl",118.4,7.1,15.1,6.6,"Carbs",351.0],["Löwenanteil - Chipotle Chili",107.0,6.2,11.0,3.4,"Snacks",100.0],["Löwenanteil - Linsen a la provence",113.0,5.2,15.0,2.9,"Carbs",570.0],["LÖWENANTEIL - Berglinseneintopf",92.5,5.3,13.6,1.6,"Carbs",100.0],["Löwenanteil - Kichererbsen-Curry",102.0,5.5,8.5,4.4,"Beverages",100.0],["Löwenanteil - Sweet Chili",91.0,5.4,11.0,2.0,"Snacks",285.0],["Löwenanteil - Italienischer Bohneneintopf",92.0,5.4,12.0,1.8,"Carbs",570.0],["Löwenanteil - Chili vegano mit veganem Hack",101.0,5.8,12.0,2.5,"Protein",570.0],["Löwenanteil - Snack Balls Kakao",385.0,19.5,43.5,13.2,"Snacks",7.0],["Löwenanteil - Piri Piri Stew",98.0,5.2,16.0,0.7,"Carbs",570.0],["Löwenanteil - African Bowl",90.0,6.5,11.0,1.8,"Carbs",100.0],["Löwensenf - Moutarde",10.0,0.4,0.0,0.5,"Carbs",5.0]]`);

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
