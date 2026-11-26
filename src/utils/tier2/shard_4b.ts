import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["4 Beignets parfum chocolat-noisette *4",394.0,6.7,48.0,19.0,"Snacks",100.0],["4 beignets à la pomme",310.0,6.6,49.0,9.6,"Snacks",100.0],["4 baby ripen at home avocados - Ripen at home avocados",197.0,1.9,1.9,19.5,"Carbs",100.0],["4 beignets chocolat noisette",385.0,6.5,47.0,18.0,"Snacks",100.0],["4 beignets pomme",282.0,6.1,41.0,8.7,"Snacks",100.0],["4 Beignets",317.0,7.0,48.0,10.0,"Carbs",100.0],["4 beignets Choco-noisette",385.0,6.5,47.0,18.0,"Snacks",100.0],["4 beignet pomme",293.0,5.2,43.0,11.0,"Carbs",100.0],["4 beignets parfum chocolat-noisette",385.0,6.5,47.0,18.0,"Carbs",100.0],["4 briochette",447.0,10.0,60.0,23.0,"Carbs",100.0],["4 Beignets Parfum Chocolat Noisette",385.0,7.5,47.0,17.0,"Carbs",100.0],["4 beignets Framboises",282.0,6.1,42.0,8.7,"Carbs",100.0],["4 beignet chocolat",385.0,6.5,47.0,18.0,"Carbs",100.0],["4 beignets Pommes",310.0,6.7,49.0,9.7,"Carbs",100.0],["4 Brochettes de viande bovine attendrie",86.0,17.0,0.6,1.6,"Carbs",100.0],["4 brochettes de viande",76.0,14.0,1.2,1.4,"Protein",100.0],["4 beignet",404.0,5.2,50.0,20.0,"Carbs",100.0],["4 beignets choco noisette",385.0,6.5,47.0,18.0,"Snacks",100.0],["4 beignet à la Pomme",310.0,6.6,49.0,9.6,"Snacks",100.0],["4beignets",394.0,6.7,48.0,19.0,"Carbs",100.0],["4 Beignets parfum abricot",307.0,5.1,44.0,12.0,"Snacks",100.0],["4beignets a la pomme",310.0,6.6,49.0,9.6,"Carbs",100.0],["4 beignets à la pomme decongeles",310.0,6.6,49.0,9.6,"Snacks",100.0],["4 beignets chocolat noisette décongelés",394.0,6.7,48.0,19.0,"Snacks",100.0],["4 beignets à la pomme décongelés",310.0,6.6,49.0,9.6,"Snacks",100.0],["4 Belgian Chocolate Muffins",421.0,5.7,48.9,21.8,"Snacks",100.0],["4 berry blend",50.0,0.7,12.1,0.4,"Fruits",100.0],["4 baguettes briochées",317.6,9.4,52.9,7.1,"Carbs",100.0],["4 ballotins de poulet",234.0,16.0,1.9,18.0,"Carbs",100.0],["4 Breaded Fish Fillets",198.0,13.1,17.4,8.3,"Protein",100.0],["4 baguettes viennoises complètes",314.0,13.0,40.0,9.9,"Carbs",100.0],["4BRO",28.0,0.0,6.8,0.5,"Carbs",100.0],["4 beignets framboise",318.0,6.7,50.0,9.7,"Snacks",100.0],["4 beef quarter pounders",161.0,18.0,3.0,8.0,"Protein",100.0],["4 brochettes de bœuf nature",88.0,16.0,1.1,1.9,"Protein",100.0],["4 brochettes de boeuf a la provencale",116.0,15.0,2.1,5.0,"Carbs",100.0],["4 burger di soia",174.0,19.0,8.5,7.0,"Fast Food / Rest.",100.0],["4 brochettes de porc",220.0,16.0,0.7,17.0,"Protein",100.0],["4 brochettes de boeuf",185.0,16.0,1.1,13.0,"Protein",100.0],["4 baguettes Viennoises",327.0,9.7,50.0,9.1,"Carbs",100.0],["4 burger de boeuf",224.0,19.0,1.0,16.0,"Fast Food / Rest.",100.0],["4 beignet a la pomme",310.0,6.6,49.0,9.6,"Snacks",100.0],["4 Baguettines viennoises",307.0,9.7,53.0,5.7,"Carbs",100.0],["4 bouchées à garnir",524.0,8.4,44.0,34.6,"Carbs",100.0],["4 beignets abricots",315.0,6.7,50.0,9.7,"Carbs",100.0],["4 beignets fourrés à la framboise",296.0,5.2,43.0,11.0,"Snacks",100.0],["4 bouchées traiteur",519.0,3.1,46.0,33.0,"Beverages",100.0]]`);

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
