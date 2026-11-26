import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Qnt metapure - Whey isolate zero",326.7,76.7,2.7,1.0,"Protein",30.0],["QNT METAPURE - 40% PROTEIN CRUNCHY BAR",338.0,40.0,25.0,13.0,"Protein",65.0],["QNT - Light Digest Vegan Chocolate Whey Protein",386.0,76.0,9.0,5.8,"Protein",100.0],["QNT Easy Body Skinny Protein Belgian Chocolate - QNT",335.0,74.0,3.5,3.0,"Protein",20.0],["Qnola Cacao & Cashew",550.0,11.0,30.0,44.0,"Fats & Nuts",100.0],["Qnola - Ginger & Goji",517.0,10.0,36.0,39.0,"Carbs",100.0],["Qnola Almond & Vanilla Quinoa Granola",537.0,15.0,29.0,42.0,"Fats & Nuts",100.0],["Qnt - Metapure",372.0,91.0,2.6,1.0,"Carbs",30.0]]`);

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
