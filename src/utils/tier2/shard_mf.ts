import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["MFT Anmol - Whole Cashews Masala",550.0,17.5,30.0,42.5,"Fats & Nuts",40.0],["Mfrancois, St François - pâte feuilletée",418.0,5.0,36.0,28.0,"Dairy",100.0],["M. Fayolle - Miel de lavandes",326.0,0.6,81.7,0.0,"Snacks",100.0],["Möfag AG - Poulet Grillsteak",145.0,18.0,1.7,7.4,"Beverages",100.0],["MF ITM",340.0,3.1,30.9,22.5,"Carbs",100.0]]`);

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
