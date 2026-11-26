import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["44% venezuela",576.0,7.7,45.0,40.0,"Carbs",100.0],["44th Street - Beef Bacon Bacon",170.0,18.0,1.0,10.0,"Protein",100.0],["44th Street - Fully Cooked Pork Roast",128.6,17.1,0.7,6.4,"Protein",140.0],["44th Street - Pork Roast",128.6,17.1,0.7,6.4,"Protein",140.0],["44th Street - Roti de boeuf braisé",171.4,17.9,0.7,10.7,"Protein",140.0],["44th Street - Slow cooked turkey breast",85.7,18.6,0.7,1.1,"Carbs",140.0],["44 Farms - Angus Uncured Beef Franks",267.5,16.1,5.4,20.1,"Protein",74.8],["44 Farms - Ground Beef",246.9,16.8,0.0,19.4,"Protein",113.4],["44 Regimen - Vegan Protein Salted Caramel",297.3,59.5,2.7,5.4,"Protein",37.0],["4/4 Breton Pur Beurre",453.0,6.1,51.0,25.0,"Carbs",100.0],["4/4aux framboise 450gr",206.0,3.0,40.0,6.4,"Carbs",100.0],["4 / 4 Sauce Armoricaine Amora",45.0,2.0,5.0,2.0,"Carbs",100.0],["4 / 4 Bisque De Homard Basso",69.0,1.4,7.6,3.0,"Carbs",100.0],["44 gatti calendario dell'avvento",543.0,6.0,62.0,30.0,"Beverages",100.0],["44X37,5G Petit Cake Fruit Paul Rocher",396.0,4.4,60.5,15.4,"Snacks",100.0],["4 / 4 Mini Ananas 30 Tranches Entieres Pareo",60.0,0.5,15.0,0.0,"Beverages",100.0]]`);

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
