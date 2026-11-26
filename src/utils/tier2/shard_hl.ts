import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Hälsans Kök - Familjepack Schnitzel Frysta",223.0,13.5,11.8,12.0,"Beverages",100.0],["Hl&r - Beef Brisket Burnt Ends",221.4,11.4,12.9,13.6,"Protein",140.0],["HŌLSOM - Barra Proteica Choco Amargo Con Naranja",485.5,40.0,7.6,32.7,"Carbs",55.0],["Hlthpunk - Mustard LB’s Dijon",224.0,10.3,11.8,13.8,"Carbs",100.0],["Hlthpunk - UFO Sauce",412.0,3.3,14.2,37.7,"Carbs",100.0],["Höll - Zungen Pastete",295.0,17.0,0.5,25.0,"Carbs",100.0],["hleb - beli tost",258.0,7.5,51.0,2.2,"Beverages",45.4],["Höllisch scharf - Füürtüfel",383.0,26.0,0.1,31.0,"Carbs",30.0],["Hluile d’olive vierge extra grecque",824.0,0.0,0.0,92.0,"Fats & Nuts",100.0]]`);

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
