import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["NG Silverhills bakery, Silver Hills Sprouted Bakery - Hemptation",263.0,15.8,42.1,4.0,"Beverages",38.0],["ÔngXen - Nouilles de riz",354.0,1.4,87.0,1.0,"Carbs",100.0],["Nguyên Houng - Châ Tiêu Tôi • Garlic Pepper Sausage",230.0,15.0,7.0,15.0,"Carbs",100.0],["Ängens - Graines de courge",614.0,37.1,2.9,48.4,"Carbs",100.0],["Ängens Laktosfri svensk mellanmjölkdryck",39.0,3.6,2.7,1.5,"Dairy",100.0],["ängens mild svensk eko yoghurt naturell",65.0,3.4,3.8,4.0,"Dairy",100.0],["ängens mild svensk eko yoghurt vanilj",70.0,2.0,10.0,2.7,"Dairy",100.0],["Änglamark - Prästos",400.0,22.0,0.0,35.0,"Carbs",100.0],["Änglamark - Herrgård Mellanlagrad",360.0,27.0,0.0,28.0,"Carbs",100.0],["Änglamark - Nötgrytbitar",118.0,21.0,0.0,3.7,"Carbs",100.0],["Änge Chark - Nötfärs 15-17 %",215.0,20.0,0.0,16.0,"Carbs",100.0],["ēngelmanns - Rökt Ost No 37",312.0,19.1,3.1,24.8,"Carbs",100.0]]`);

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
