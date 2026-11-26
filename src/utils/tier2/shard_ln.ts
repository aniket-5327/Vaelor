import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["LNA - Aiguillettes poulet",104.0,23.0,0.0,1.3,"Protein",100.0],["L.N.U.F - Semoule au lait saveur vanille",117.0,3.1,19.4,2.9,"Carbs",100.0],["Lännentila - Perunarieskaset",189.0,4.4,31.0,2.2,"Carbs",100.0],["Lnoux de coco et beurre de cajou",509.1,9.1,63.6,23.6,"Carbs",100.0],["Lönneberga - Kycklingspett BBQ Original",100.0,21.0,1.4,1.3,"Carbs",100.0],["Ländle Sura Käs",117.0,28.0,0.2,0.5,"Carbs",100.0],["Ländlemilch - Ländle Sauerkäse",117.0,28.0,0.2,0.5,"Carbs",100.0],["Lönneberga - Kyckling Ben Grill",119.5,16.0,1.8,5.4,"Carbs",100.0],["Lönneberga - Kycklingben",120.0,16.0,1.8,5.4,"Carbs",100.0],["Lönneberga - Buffalo Wings",190.0,19.0,1.8,12.0,"Carbs",100.0],["Lönneberga - Buffalo wings grillkrydda",190.0,19.0,1.8,12.0,"Carbs",100.0],["Lönneberga - Kryddade Kycklingvingar",190.0,19.0,1.8,12.0,"Carbs",100.0],["Lönneberga Svensk Fågel - Buffalo Wings",190.0,19.0,1.8,12.0,"Carbs",100.0],["LNUF Ladhuie Distribution, Ursi - Gâteau de Riz sur Lit de Caramel",130.0,2.7,25.0,2.1,"Beverages",125.0],["L.N.U.F Montayral, Ursi - Ile flotante sur créme anglaise",124.0,4.5,22.0,2.2,"Snacks",100.0],["LNUF MDD, Sans marque - Semoule au lait Saveur Vanille",117.0,3.1,19.4,2.9,"Carbs",200.0],["LNUF - Bifidus saveur citron",88.0,3.3,12.2,2.9,"Dairy",100.0],["LNUF MDD - Panna Cotta Nappé de caramel 4 x 90 g",170.0,2.3,19.9,9.0,"Carbs",90.0],["L. N. U. F. MDD - Yaourt au Lait Entier Saveur Vanille",90.0,2.9,13.0,3.0,"Dairy",100.0],["LNUF Vallet, Sans marque - Riz au lait Saveur Vanille",117.0,2.8,20.1,2.8,"Carbs",200.0]]`);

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
