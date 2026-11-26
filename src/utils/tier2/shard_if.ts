import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Ifratellli - Tortellonis farcis ricotta épinard",176.5,4.8,11.9,11.7,"Carbs",450.0],["IFC - Snow Crab",70.0,16.0,0.0,0.5,"Carbs",100.0],["IFC - Black Tiger Shrimp Skewers",96.0,22.4,0.0,0.0,"Protein",125.0],["IFC - Canadian Cold Water Shrimp",60.0,13.0,0.0,0.5,"Protein",100.0],["IFC - Tempura Shrimp",256.0,10.4,20.8,14.4,"Protein",125.0,12.5],["IFC - Breaded Calamari Rings",224.0,8.0,21.6,12.8,"Carbs",125.0,25.0],["IFC Seafood - Canadian snow crab clusters - Wild Caught",70.0,16.0,0.0,0.5,"Carbs",100.0],["Ifa Eliges - Barritas de cereales chocolate plátano",416.0,5.8,69.0,13.0,"Snacks",100.0],["I friabili al grano arso",472.0,9.0,57.0,21.0,"Carbs",100.0],["I fasoi de piero cula",396.6,16.2,37.1,17.1,"Carbs",100.0],["IFB - Basa Fish",47.9,8.1,1.5,1.1,"Protein",100.0],["Ifood - Frozen Ramen Noodles",280.0,10.0,57.0,1.0,"Fast Food / Rest.",100.0],["Ifantis - Olives vertes a la Méditerranéenne ail et persil",146.0,1.4,1.9,14.2,"Fats & Nuts",100.0],["I fiocchi 5 CEREALI",338.0,11.0,65.0,2.0,"Carbs",100.0],["I.F.F.S.p.A. - Dessert yogurt e quark",251.0,5.8,36.0,8.0,"Dairy",100.0],["IFA Eliges Proteína",74.0,10.0,4.3,1.6,"Carbs",100.0],["I frutti di oswald",49.0,0.0,11.0,0.0,"Carbs",100.0],["Ifantis - Пеперони",243.0,10.0,7.0,20.0,"Carbs",100.0],["I frollogolosi",501.0,6.6,69.0,15.0,"Carbs",100.0]]`);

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
