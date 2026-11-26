import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["U - Quinoa",358.0,14.0,58.0,4.7,"Beverages",100.0],["U - Queso Manchego AOP Brebis",440.0,24.0,0.5,38.0,"Carbs",100.0],["U - Quenelles de brochet sauce nantua aromatisée",124.0,3.4,11.0,7.2,"Protein",200.0],["U - Quenelle de veau sauce financière aromatisée boîte de 400g",147.0,3.8,12.0,9.4,"Carbs",200.0],["U - Quatre quarts 250g",433.0,5.8,47.0,25.0,"Snacks",100.0],["U - Queues de crevettes cuites décortiquées 300g",69.0,15.0,0.5,0.8,"Protein",100.0],["U - Queues d'écrevisses de Louisiane",81.0,18.0,0.5,1.0,"Protein",100.0],["U - Quiches lorraine,",294.9,9.5,20.6,19.1,"Fast Food / Rest.",130.0],["U - Quiche Lorraine 400g",254.0,7.6,20.0,16.0,"Protein",200.0],["U - Quenelles nature",219.0,5.8,14.0,15.0,"Carbs",120.0],["U - Quatre quarts pur beurre 800g",433.0,5.8,47.0,25.0,"Snacks",50.0],["U - Quatre quarts long pur beurre 500g",433.0,5.8,47.0,25.0,"Snacks",50.0],["U - Quatre-quarts",433.0,5.8,47.0,25.0,"Snacks",100.0],["U - Quiche Lorraine Jambon",245.0,7.0,30.0,15.0,"Fast Food / Rest.",150.0],["U - Quinoa étui de 400g",358.0,14.0,58.0,6.1,"Beverages",100.0],["U - Quenelles cuisinez facile",291.0,2.8,66.0,1.4,"Carbs",100.0],["U - Quenelles de volaille sauce champignons boîte de 400g",135.0,3.0,12.0,8.4,"Protein",200.0],["U - Quiche Lorraine la french, spécial micro-ondes",268.0,11.0,11.0,20.0,"Fast Food / Rest.",220.0],["U - Queues de crevettes cocktail bio",88.4,20.0,0.5,0.6,"Protein",100.0],["U - Quiche lorraine",262.0,8.8,18.0,17.0,"Fast Food / Rest.",130.0],["U - Quiche lorraine 2x130g",262.0,8.8,18.0,17.0,"Carbs",100.0],["U - Queues de crevettes ASC décortiquées deveinées avec sauce curry surgelées",82.0,6.3,4.1,4.5,"Protein",100.0],["U - Queues de crevettes ASC décortiquées deveinées avec sauce crémeuse ailsurgelées",156.0,8.2,2.8,12.0,"Protein",100.0],["U - Quart de Jambon sec - x16 tranches, 220g",219.0,29.0,0.5,11.0,"Carbs",100.0],["U - Quinoa boulgour tomates olives",147.0,4.1,22.0,4.0,"Beverages",100.0],["U - Quinoa boulgour tomates olives st micro-ondable 2' 250g",147.0,4.1,22.0,4.0,"Fats & Nuts",100.0],["U - Quenelles de brochet sauce nantua aromatisée Boîte 1/2 de 400g",146.0,3.7,12.0,9.0,"Protein",100.0],["U - Quenelle nature x6 240g",200.0,6.3,16.0,12.0,"Carbs",120.0],["U - Quart de jambon serrano",223.0,32.0,1.1,10.0,"Carbs",100.0],["U - Quart de Jambon Serrano - x18 tranches, 220g",223.0,32.0,1.1,10.0,"Carbs",100.0]]`);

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
