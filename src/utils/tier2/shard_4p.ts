import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["4 pack pizza bagel",204.0,11.5,24.8,6.2,"Beverages",113.0],["4 PEPPERCORN BLEND MÉLANGE DE 4 POIVRES",0.0,0.0,0.0,0.0,"Carbs",100.0],["4 Pains pour Hamburgers Géant",291.0,7.8,49.7,6.2,"Fast Food / Rest.",100.0],["4 pains au chocolat 24%",622.0,9.1,54.0,30.0,"Carbs",100.0],["4:pm",467.0,33.4,2.1,28.7,"Carbs",100.0],["4 pais choco+ - E.leclerc - E.leclerc",461.0,8.2,48.0,26.0,"Carbs",100.0],["4 pains au chocolat + 4 croissants",455.0,8.9,40.0,28.0,"Carbs",100.0],["4 pains au chocolat",324.0,5.5,33.0,19.0,"Carbs",100.0],["4 pain choco + 4 croissant beurre",413.0,7.9,43.0,23.0,"Snacks",100.0],["4P Doony s choco décongelé",432.0,6.8,41.0,27.0,"Carbs",100.0],["4 pains au chocolat beurre AOP",436.0,7.9,40.0,27.0,"Snacks",100.0],["4 pains choc AOP / 4 croissants AOP",401.0,11.0,46.0,19.0,"Carbs",100.0],["4 pains au raisin leclerc",333.0,5.6,56.0,9.0,"Carbs",100.0],["4pain choc + 4 croissant",394.0,6.9,22.0,22.0,"Snacks",100.0],["4 pains chocolat + 4 croissants",376.0,7.9,39.0,20.0,"Carbs",100.0],["4 pains a hambuger",310.0,9.7,52.0,6.5,"Carbs",100.0],["4 pilons de poulet blanc",134.0,18.0,0.0,6.9,"Protein",100.0],["4 pilons de poulet",134.0,18.0,0.0,6.9,"Protein",100.0],["4 pilons de poulet jaune",134.0,18.0,0.0,6.9,"Protein",100.0],["4 pains au chocolat et 4 croissants",226.0,5.2,23.2,12.5,"Snacks",100.0],["4 pain choco + 4 croissants",383.0,6.6,39.0,22.0,"Carbs",100.0],["4 pain coco + 4 croissants",383.0,6.6,39.0,22.0,"Carbs",100.0],["4 Puff Pastry Mince Pies",357.0,4.3,54.6,12.7,"Carbs",100.0],["4pain Kebab",204.0,8.0,53.0,4.0,"Carbs",100.0],["4 pretzel baguettes",314.0,7.8,56.9,3.9,"Beverages",51.0],["4 pretzel baguettes multigrain mini",376.0,10.6,55.3,12.9,"Beverages",85.0],["4 pains choc+ 4 croissants",445.0,7.7,45.0,26.0,"Carbs",100.0],["4 pains au chocolat au beurre",437.0,8.5,40.0,26.0,"Snacks",100.0],["4 pains aux raisins 360g",264.0,5.1,40.0,9.8,"Carbs",100.0],["4 petits pains",252.0,8.5,51.0,1.1,"Carbs",100.0],["4 pommes de terre farcies façon Orloff",157.0,6.3,11.0,9.5,"Carbs",100.0],["4 PETITS FARCIS DE POULET AUX LEGUMES",190.0,16.0,0.0,14.0,"Carbs",100.0],["4 panes au fromage 100% Dinde",134.0,23.0,0.0,4.6,"Carbs",100.0],["4 puntas de jamón curado",410.0,25.9,1.1,33.6,"Carbs",100.0],["4 poitrines mexicaines",256.0,16.0,1.2,21.0,"Carbs",100.0],["4 portions au poisson pané",209.0,11.2,17.2,10.4,"Carbs",100.0],["4 pavés de saumon",197.0,20.0,0.5,13.0,"Protein",100.0],["4 pommes de terre farcies",181.0,7.4,9.4,12.9,"Carbs",100.0],["4 pains Hot dog",281.0,9.1,48.0,4.9,"Carbs",100.0],["4 Pommes de terre Gratinées à la Savoyarde",96.0,3.4,15.0,1.8,"Carbs",100.0],["4 petits gourmands feuilletés pizza",250.0,4.5,23.0,15.0,"Fast Food / Rest.",100.0],["4 panés de poulet à la viennoise cuits,Halal",259.0,14.0,21.0,13.0,"Protein",100.0]]`);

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
