import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["LCW - Gummibärchen",201.0,6.0,73.0,0.2,"Snacks",100.0],["L.casei",62.6,2.7,9.8,1.4,"Carbs",100.0],["Lá Casa Rosa - Black Truffle Mashed Potatoes",107.1,1.4,17.9,3.6,"Vegetables",140.0],["L-Carnitine 3000 & Green Tea",10.0,0.0,0.0,0.0,"Beverages",100.0],["L-carnitine liquid 3000",10.0,0.0,0.0,0.0,"Carbs",100.0],["L'éclat des saveurs",569.0,8.5,33.0,43.0,"Carbs",100.0],["L’éclair de génie - Barre chocolat lait noix de pécan",624.0,7.7,25.6,56.3,"Carbs",100.0],["L’éclair de Génie - Barlette chocolat noir caramel sarrasin",519.0,5.7,37.0,35.6,"Carbs",35.0],["L casel",65.0,2.4,10.3,1.5,"Carbs",100.0],["Lc1 con proibito",70.0,2.3,13.0,0.8,"Carbs",100.0],["Läckerlihus - Choco Lä Herz",443.0,5.0,64.0,17.0,"Carbs",55.0],["LCW - Zuckerfreie Gummibonbons",201.0,6.0,73.0,0.2,"Carbs",10.0],["Lchanvre - Farine de chanvre biologique",484.2,44.8,21.3,16.6,"Carbs",100.0],["L-carnitine",1.0,0.0,0.0,0.0,"Carbs",100.0],["L- Cartinine - L cartinine 2000 Mg",1.0,1.0,1.0,1.0,"Beverages",100.0],["L-carnitin",3.0,0.5,0.5,0.5,"Carbs",100.0],["Lácteas Zamoro - El Sanabrés Queso Viejo de Oveja",451.0,23.0,1.0,41.0,"Beverages",100.0],["Läckerli",392.0,5.7,71.0,8.6,"Carbs",100.0],["LC1 vital",74.0,2.3,12.0,0.8,"Carbs",100.0],["Lc1 con probiotico",64.0,2.4,11.0,0.8,"Carbs",100.0],["Lc1",67.0,2.3,12.0,0.8,"Carbs",100.0]]`);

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
