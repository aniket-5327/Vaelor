import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["8 croissants - 8 pains chocolats",423.0,8.9,36.0,26.0,"Carbs",100.0],["8 croissants + 8 pains chocolat 3 meunier",447.0,7.9,47.0,28.0,"Carbs",100.0],["8 Croissants et 8 Pains au chocolat",350.0,6.1,36.0,20.0,"Snacks",100.0],["8ct Wheat Hamburger Buns",274.2,14.5,48.4,4.0,"Beverages",100.0],["8 crêpes délicieuses",328.0,9.5,44.9,11.9,"Carbs",100.0],["8 croissants beurre aop",423.0,8.9,36.0,26.0,"Dairy",100.0],["8 crêpes gouts chocolat",457.0,6.8,59.0,21.0,"Carbs",100.0],["8croissant P.B 3 Menier",380.0,6.8,40.0,21.0,"Carbs",100.0],["8 crepes bretonnes",289.0,8.2,39.7,10.5,"Carbs",100.0],["8 croissants + 8 pains chocolat",409.0,8.8,44.0,21.0,"Carbs",100.0],["8 Cuisses de cailles confites",189.0,23.9,0.0,10.4,"Carbs",100.0],["8 Chewy milk choc chip cereal bars",426.0,4.7,67.0,14.0,"Dairy",100.0],["8 crêpes nature",201.0,6.3,23.0,8.6,"Carbs",100.0],["8 chorizo à griller",219.0,16.0,3.5,16.0,"Carbs",100.0],["8 Choux A Garnir PT Fourn",533.0,17.0,37.0,35.0,"Carbs",100.0],["8 chaussons aux pommes",362.0,4.1,50.0,15.8,"Snacks",100.0],["8 Coquilles Apéritives",121.0,8.5,4.6,7.6,"Carbs",100.0]]`);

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
