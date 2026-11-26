import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["8 mini beignets fourrés au chocolat noisette",428.0,6.8,45.0,24.0,"Snacks",100.0],["8 mini beef burgers",285.0,15.3,27.1,12.5,"Protein",100.0],["8 meringe nests",393.0,4.2,93.6,0.5,"Carbs",100.0],["8 Mini-beignets caramel",390.0,7.0,47.0,19.0,"Snacks",100.0],["8 mini beignets fourrés",428.0,6.8,45.0,24.0,"Snacks",100.0],["8 mini-beignets fourrés chocolat et noisettes",428.0,6.8,45.0,24.0,"Carbs",100.0],["8 mini beignet",423.0,6.0,45.0,24.0,"Carbs",100.0],["8 mini-beignets",323.0,5.4,42.0,14.0,"Carbs",100.0],["8 mini-beigets fourrés aux pommes",326.0,5.3,38.0,17.0,"Carbs",100.0],["8 mini beignets fourres chocolat noisettes",428.0,6.8,45.0,24.0,"Snacks",100.0],["8 mini beignets Saveur chocolat et noisettes",428.0,6.8,45.0,24.0,"Carbs",100.0],["8 Mini Beignets pomme",335.0,5.8,40.0,17.0,"Snacks",100.0],["8 mini beignets fourrés chocolat noisettes",428.0,6.8,45.0,24.0,"Snacks",100.0],["8 minis beignets fourrés",323.0,5.4,42.0,14.0,"Snacks",100.0],["8 Mini beignets fourrés framboise",323.0,5.4,42.0,14.0,"Carbs",100.0],["8 mini beignets fruits rouges",342.0,6.4,40.0,17.0,"Fruits",100.0],["8 Mini muffins pomme",340.0,3.7,47.0,14.9,"Snacks",100.0],["8 mini muffins fourrés",421.0,3.3,53.0,21.0,"Snacks",100.0],["8 mini beignets fourrés pomme",328.0,5.3,38.0,17.0,"Carbs",100.0],["8 Mini Beignet Chocolat",415.0,8.0,46.0,22.0,"Carbs",100.0],["8 minis beignets fourres chocolats noisettes",428.0,6.8,45.0,24.0,"Snacks",100.0],["8 mini-beignets pomme",335.0,5.8,40.0,17.0,"Carbs",100.0],["8 mini-beignets choco-noisettes",419.0,6.8,48.0,22.0,"Carbs",100.0],["8 mini beignets",415.0,8.0,46.0,22.0,"Carbs",100.0],["8 Mini-Beignets saveur chocolat et noisette",428.0,6.8,45.0,24.0,"Carbs",100.0],["8 mini beignets chocolat noisettes",428.0,6.8,45.0,24.0,"Snacks",100.0],["8 mini-beignets fourrés au Chocolat Noisettes",428.0,6.8,45.0,24.0,"Carbs",100.0],["8 mini beignet chocolat noisettes",428.0,6.8,45.0,24.0,"Snacks",100.0],["8 mini beignets chocolat et noisettes",428.0,6.8,45.0,24.0,"Snacks",100.0],["8 mini-beignets Fruits rouges",322.4,5.4,42.0,14.0,"Fruits",100.0],["8 minis gâches",359.0,8.4,50.0,14.0,"Carbs",45.0],["8 mini beignets chocolat",428.0,6.8,45.0,24.0,"Carbs",100.0],["8 mushroom blend Matcha Tea Drink",350.0,25.0,50.0,0.0,"Beverages",100.0],["8 Mini-gâches aux carreaux de chocolat",355.0,7.9,48.0,14.0,"Carbs",100.0],["8 mini tartes",314.0,9.9,28.0,18.0,"Carbs",100.0],["8 mini coquilles Saint-Jacques",133.0,6.8,8.0,8.2,"Carbs",100.0],["8 mini bouchées feuilletées forme lapin",565.0,9.7,46.6,37.2,"Beverages",100.0],["8 mini nems aux crevettes",200.0,4.2,21.0,11.0,"Protein",100.0],["8 minu-beignets chocolat noisette",428.0,6.8,45.0,24.0,"Carbs",100.0],["8 mini beignet abricot (produit décongelé)",342.0,6.4,40.0,17.0,"Carbs",100.0],["8 mini beignets goût chocolat",427.0,3.0,49.0,23.0,"Carbs",100.0],["8 mini-beignet",335.0,5.8,40.0,17.0,"Carbs",100.0],["8 mini beignet pomme",335.0,5.8,40.0,17.0,"Carbs",100.0],["8 mini muffins coeur fondant au caramel",423.0,5.1,53.0,21.0,"Snacks",100.0],["8 mini quiches cocktails",273.0,10.0,19.0,18.0,"Carbs",100.0],["8 marrons glaces bio",311.0,1.2,74.0,0.5,"Carbs",100.0]]`);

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
