import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["2 g sugar plain greek lowfat yogurt",53.3,8.0,2.0,1.3,"Dairy",150.0],["2 Garlic Baguettes",337.0,7.9,44.7,13.6,"Beverages",100.0],["2 galettes parmesan-basilic",234.0,8.2,29.0,8.4,"Carbs",100.0],["2 galettes de blé noir",155.0,6.0,19.2,5.5,"Carbs",100.0],["2 galettes de boulgour",167.0,6.3,12.0,9.4,"Carbs",100.0],["2 Guys With Knives - Asian Peanut Chicken Wrap",181.3,8.5,18.9,8.3,"Protein",375.0],["2 german pretzels sesame seed",319.0,8.8,57.5,6.2,"Beverages",1.0],["2 garlic & coriander naan breads",255.0,7.5,47.0,3.4,"Carbs",100.0],["2 Galettes frangipane",420.0,6.5,33.0,29.0,"Snacks",100.0],["2 Grillspiess gewürzt, mit Pfeffer",174.0,20.0,1.1,10.0,"Carbs",100.0],["2 galette pur blé noir",164.0,10.8,17.6,5.3,"Carbs",100.0],["2 gâteaux bio au fromage blanc",218.0,9.0,29.0,7.3,"Beverages",100.0],["2 gâteaux bio au fromage blanc fruits de la passion",175.0,8.5,25.0,3.9,"Beverages",100.0]]`);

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
