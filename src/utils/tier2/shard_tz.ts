import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Tzatziki grec",333.3,1.7,6.7,36.7,"Carbs",100.0],["Tzatziki vinaigrette yogourt grec",200.0,3.3,6.7,20.0,"Carbs",100.0],["Tzatziki greek yogurt dip",166.7,6.7,6.7,12.0,"Dairy",100.0],["Tzaziki",185.0,2.6,7.2,15.8,"Carbs",100.0],["TZATZIKI CREAMY GARLIC CUCUMBER DIP",125.0,1.8,7.1,8.9,"Dairy",100.0],["Tzatziki mix",231.0,6.8,47.0,1.0,"Carbs",100.0],["Tzatziki Cashew Dip",266.7,6.7,3.3,23.3,"Fats & Nuts",100.0],["Tzatziki original",60.0,1.0,2.0,5.0,"Carbs",100.0],["Tzatziki tartinade",166.7,3.3,16.7,16.7,"Carbs",100.0],["T ZIT D'ROP",340.0,1.3,82.6,0.5,"Carbs",100.0],["Tzatziki salsa de Yogur griega",229.0,1.3,9.0,21.0,"Carbs",100.0],["Tzatziki ALDI",74.0,2.9,4.6,4.8,"Carbs",140.0],["Tézier - 42 Cannelloni à farcir",360.0,12.0,73.0,1.4,"Beverages",100.0],["Tézier - Coquilles a farcir TEZIER",363.0,12.5,75.0,1.2,"Carbs",100.0],["tézier - cannelloni rond à farcir",360.0,12.0,73.0,1.5,"Carbs",100.0],["Tézier - Lasagne Géante à farcir",360.0,12.0,73.0,1.5,"Carbs",100.0],["Tézier - Lasagne Bio à farcir",350.0,12.0,73.0,1.5,"Beverages",100.0],["Tézier - Farfalle",375.0,13.5,71.0,1.5,"Beverages",100.0]]`);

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
