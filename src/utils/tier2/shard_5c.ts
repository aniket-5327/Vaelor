import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["5 Corners Meats - Extra Lean Ground Beef",140.0,20.0,0.0,7.0,"Protein",100.0],["5 Croissant et 5 pains choco",407.0,7.2,46.0,21.0,"Carbs",100.0],["5 croissants 5 pains au chocolat",325.0,5.7,33.0,18.0,"Carbs",100.0],["5 croissants + 5 pains chocolats",351.0,6.1,36.0,20.0,"Carbs",100.0],["5 Croissants + 5 Pain au chocolat",480.0,8.5,50.0,27.0,"Carbs",100.0],["5 croisant 5 pain au chocolat",426.0,7.6,42.0,25.0,"Carbs",100.0],["5 croisant et 5 pains au chocolat",392.0,6.9,41.0,22.0,"Snacks",100.0],["5 croissants/5 pains chocolat",468.0,9.5,49.0,26.0,"Snacks",100.0],["5croissants+ 5 pains chocolat",419.0,7.3,23.0,24.0,"Carbs",100.0],["5 croissants +5 pain au chocolat (chocolatine) pur beurre",392.0,6.9,41.0,22.0,"Snacks",100.0],["5 CROISSANT+5 PAIN CHOCO",382.0,6.7,36.0,23.0,"Carbs",100.0],["5 croissants + 5 choco",420.0,7.4,43.0,24.0,"Carbs",100.0],["5 Croissant +5 pains au chocolat",394.0,6.0,41.0,22.0,"Snacks",100.0],["5 croissants et 5 pains au chocolat leclerc",394.0,6.0,41.0,22.0,"Carbs",100.0],["5 croissants + 5 pain aux chocolats",438.0,7.7,45.0,25.0,"Carbs",100.0],["5croissants + 5pains choco",380.0,7.8,41.0,20.0,"Carbs",100.0],["5 croissants + 5 choco tourneso",425.6,7.4,52.8,19.3,"Dairy",100.0],["5 croissants + 5 pains choco",399.0,8.0,43.0,21.0,"Carbs",100.0],["5croissant+5pains au chocolat",377.0,6.6,39.0,21.0,"Carbs",100.0],["5 chicken satay",193.0,19.0,8.4,9.2,"Protein",100.0],["5 chipolatas aux herbes",259.0,15.0,0.3,22.0,"Snacks",100.0],["5 croissant + 5 pain au chocolat",475.1,9.1,43.0,29.0,"Carbs",100.0],["5croissants+5pains choco beurre",241.0,0.0,50.0,1.2,"Carbs",100.0],["5 croissants + 5 pains au choco",410.0,7.8,44.0,22.0,"Carbs",100.0],["5 croissant + 5 pains choco",424.0,7.5,44.0,24.0,"Snacks",100.0],["5 Croissants + 5 Pains Chocs",383.0,0.9,40.0,21.0,"Carbs",100.0],["5 croissants 5 pains choc'",381.0,12.0,19.0,22.0,"Carbs",100.0],["5 croissants et 5 pains chocolat",383.0,6.8,40.0,21.0,"Carbs",100.0],["5 croissant + 5 pain choco margarine",50.0,17.0,15.8,14.0,"Snacks",100.0],["5 croissants et pains au chocolat",0.0,0.0,0.0,0.0,"Snacks",100.0],["5 croisant + 5 pains Chocolat",417.0,8.5,44.0,23.0,"Carbs",100.0],["5 croissant+5 choco",403.0,7.9,43.0,22.0,"Carbs",100.0],["5 cakes bouchons",377.0,4.7,60.9,12.7,"Carbs",100.0],["5 céréales & graines",241.0,7.7,38.0,4.9,"Beverages",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
