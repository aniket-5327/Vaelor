import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Méga guimauves",321.4,3.6,82.1,0.0,"Snacks",100.0],["MG Foods - Pulled Pork Mac & Cheese",227.0,8.6,34.7,5.8,"Protein",326.0],["MG Foods - Roasted turkey wrap",360.0,22.0,48.0,11.0,"Carbs",188.0],["MG Foods - Oreo delight",182.4,0.6,30.6,6.5,"Carbs",170.0],["MG Foods - Spicy breakfast burrito",148.1,7.4,16.5,7.4,"Fast Food / Rest.",283.0],["MG - Chicken & Pepperoni Bistro Box",255.8,19.2,4.1,18.6,"Protein",172.0],["MG Foods - El Cubano Sandwich",231.1,12.3,25.0,9.4,"Fast Food / Rest.",212.0],["MG Foods - Turkey And Cheddar Blt",205.4,12.4,15.7,10.3,"Carbs",185.0],["MG Foods - Chicken BLT Wrap",166.0,11.9,19.6,4.3,"Protein",235.0],["MG Foods - Black Forest Ham & Cheddar Sandwich",207.4,12.8,24.5,6.4,"Fast Food / Rest.",188.0],["MG Foods - Southwest Veggie Wrap",183.7,5.7,24.4,7.8,"Protein",283.0],["Mgret de canard fumé tranché",325.0,19.0,1.6,27.0,"Carbs",100.0],["Méga bouchées de granola salé",466.7,10.0,50.0,26.7,"Carbs",100.0],["M - Ginger Beer",28.5,0.1,6.9,0.0,"Beverages",350.0],["Méga shake",380.0,0.0,81.0,0.0,"Beverages",100.0],["Mg eau minerale naturel",0.0,0.0,0.0,0.0,"Beverages",100.0],["M. Gosselin, Maison Gosselin - Confiture de lait nature",288.0,7.4,57.0,3.5,"Dairy",100.0],["Mágicas - Galletas integrales artesanales albahaca",363.3,8.0,48.3,15.3,"Carbs",30.0],["Mgret pato fresco",363.0,14.0,2.5,33.0,"Carbs",100.0],["méga utuixu la barre corsée",540.0,5.0,63.0,30.0,"Carbs",100.0],["Mggi - court bouillon, citron et fines herbes",2.0,0.5,0.5,0.5,"Beverages",11.2],["Méga t'Oeufs",546.0,6.5,57.0,32.0,"Carbs",100.0],["Méga oeufs",559.0,6.0,58.0,31.0,"Carbs",100.0],["Méga T’ooeufs",535.0,4.3,61.0,30.0,"Carbs",100.0],["Méga pépites",501.0,5.3,62.0,25.0,"Carbs",100.0],["Méga viennois sauce blanche dinde oignons",265.0,8.4,29.0,12.0,"Fast Food / Rest.",100.0],["Méga classic bâtonnet caramel au beurre salé",315.0,2.5,38.7,16.6,"Carbs",100.0]]`);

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
