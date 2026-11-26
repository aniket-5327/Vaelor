import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["8 pack sesame hamburger buns",320.0,8.0,46.0,10.0,"Beverages",50.0],["8 pains au lait frais bio",345.0,9.3,51.0,11.0,"Carbs",100.0],["8 pains au chocolat AOP",518.0,10.0,48.0,31.0,"Snacks",100.0],["8 pains au chocolat et 8 croissants",447.0,7.9,47.0,25.0,"Snacks",100.0],["8 pains au chocolat",403.0,6.5,47.0,20.8,"Carbs",100.0],["8 pain choco 8croissants",448.0,7.7,46.0,25.0,"Carbs",100.0],["8 Pains au chocolat au beurre",367.0,6.4,38.0,21.0,"Carbs",100.0],["8\\" pizza crust seasoned",211.0,1.8,47.4,1.8,"Beverages",57.0],["8 pains au lait frais",345.0,9.3,51.0,11.0,"Carbs",100.0],["8 pains au lait frais pépites de chocolat",352.0,9.6,47.0,13.0,"Beverages",100.0],["8 pains au lait",331.0,9.7,52.0,8.7,"Dairy",100.0],["8 petits farcis de poulet à la provencale",221.0,15.0,2.0,17.0,"Protein",100.0],["8 pains au chaucolat pur beurre",396.0,1.7,47.0,19.0,"Carbs",100.0],["8 Pouletflügel gewürzt",191.0,18.0,0.5,13.0,"Carbs",100.0],["8 poitrines de porc barbecue",308.0,15.6,1.7,26.6,"Protein",100.0],["8 paupiettes de dinde",259.0,18.0,2.3,20.0,"Carbs",100.0],["8 Paquets De Maxi Fonds De Tarte Choco x 3",336.0,6.8,70.0,9.0,"Carbs",100.0],["8 Paquets De Magdalenas Marbrées x 8",436.0,5.0,56.0,21.0,"Snacks",100.0]]`);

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
