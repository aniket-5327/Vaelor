import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["4 donuts simpson assortis",470.0,5.0,46.3,28.9,"Snacks",100.0],["4 Donut Parfum chocolat Décongelés",412.0,5.5,49.0,21.0,"Snacks",100.0],["4D - Lucky Fish Gummy",325.0,7.5,72.5,0.0,"Protein",40.0,10.0],["4D - CRYSTAL JEWELS",343.8,0.0,77.1,0.0,"Carbs",35.0],["4D - Gummy",333.3,6.7,80.0,0.0,"Carbs",30.0,6.0],["4 dots noir fourr decor",466.0,5.7,43.0,29.0,"Carbs",100.0],["4 dark chocolate flavour coated nut & sea salt",535.0,17.0,15.0,41.0,"Snacks",100.0],["4 Doonys au sucre",417.0,6.1,44.0,24.0,"Snacks",100.0],["4 doony’s chocolat",436.0,7.9,38.0,27.0,"Carbs",100.0]]`);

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
