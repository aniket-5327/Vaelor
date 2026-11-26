import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["MDS Food - Chips Tortillas au Mais au Fromage",480.0,6.5,60.4,22.3,"Snacks",100.0],["Médium cheddar mi-fort",120.0,7.0,1.0,10.0,"Carbs",100.0],["Médaillon de mousse de canard au porto",464.0,8.5,5.7,45.3,"Carbs",100.0],["MDist - Queso De Frier",321.4,21.4,3.6,25.0,"Carbs",28.0],["Médaille poulet",156.8,17.3,0.5,10.8,"Carbs",100.0],["Médaillons de porc",156.8,17.3,0.5,10.8,"Carbs",100.0],["md - snack con legumi",422.0,13.7,64.8,0.0,"Snacks",100.0],["Médaillons de porc enrobés de bacon",147.1,18.2,4.1,5.9,"Carbs",100.0],["Médallions de porc",228.1,19.3,0.0,17.5,"Carbs",100.0],["Médard - Rye & Hemp Crackers",428.6,9.5,57.1,16.7,"Snacks",42.0],["MD - Milk Protein Powder",352.0,80.0,3.2,2.4,"Protein",12.5],["Médaillon porc - Metro Go",147.1,15.9,4.1,7.1,"Carbs",170.0],["MDist - Spicy Cocktail Sticks By MDist",35.7,0.0,3.6,3.6,"Carbs",28.0],["Mdist - Shrimp: Cooked, Peeled, Deveined, Tail-off",58.8,12.9,0.0,0.6,"Protein",85.0],["M. de Turenne - Raviolis au boeuf français",63.0,2.1,5.9,3.4,"Carbs",100.0],["MDH - Butter Chicken Masala",220.4,10.0,26.2,8.4,"Protein",100.0],["Médaillons de soja",390.0,49.0,22.0,7.0,"Carbs",100.0],["M de Mani - Crema de cacahuate M de Maní Cacahuatina original",585.0,24.0,14.0,50.0,"Carbs",100.0],["MD - Krapfen Alla Crema",415.9,11.3,60.0,14.3,"Carbs",70.0],["Md - Ciambella Vuota",391.0,5.6,44.0,21.0,"Carbs",100.0],["Mädel",611.0,25.1,5.3,52.6,"Carbs",100.0],["Médaillons mendiants",531.0,6.8,53.6,31.0,"Carbs",100.0],["Médaillon à l ardennaise",120.0,19.0,2.1,4.2,"Carbs",100.0],["Médaillon de veau",182.0,21.0,1.8,11.0,"Carbs",100.0],["MD - Parmiggiano Reggiano",392.0,33.0,0.0,28.0,"Protein",100.0],["Médaillon de poulet",114.0,25.0,1.0,1.5,"Carbs",100.0],["Mú di bruna",219.0,11.0,4.0,18.0,"Carbs",100.0],["Médaillons de blanc de poulet",111.0,25.0,0.5,1.0,"Carbs",300.0],["Médaillon d'andouille de campagne fumée à la cheminée",230.0,14.0,0.5,19.0,"Carbs",100.0],["Médaillons de filet de dinde marinés aux fines herbes & paprika",88.0,19.5,1.1,0.6,"Carbs",100.0],["Médaillon de dinde",107.0,25.0,0.5,0.9,"Carbs",100.0],["Médaillons de dinde fermière élevées en plein air",108.0,25.0,0.0,0.9,"Carbs",100.0],["médaillon lomo porc iberique",166.0,20.0,0.5,9.4,"Carbs",100.0],["Médaillons filet mignon piment",120.0,19.0,0.7,4.6,"Carbs",100.0],["Médaillon ardennais",107.0,23.0,1.6,2.9,"Carbs",100.0],["Médaillon de porc",115.0,24.0,0.0,2.4,"Carbs",100.0],["Médaillon au poivre",160.0,11.0,6.8,9.3,"Carbs",100.0],["Médaillons de boeuf",102.0,22.0,0.2,1.5,"Carbs",100.0],["Md - Lonza a fette di suino",134.0,24.0,0.5,4.2,"Carbs",100.0],["MD - Petto a Fette di Pollo",141.0,30.1,0.0,2.0,"Carbs",100.0],["Médaillon porc fumé",107.0,23.0,1.6,2.9,"Carbs",100.0],["Médaillon de porc fumée",120.0,19.0,2.1,4.2,"Carbs",150.0],["Médaillon de porc fumé",120.0,19.0,2.1,3.0,"Carbs",100.0],["MDD BS",362.0,11.0,0.0,37.0,"Carbs",100.0],["Médaillons de saumon fumé à l aneth et aux zestes de citron",370.0,18.0,0.0,32.0,"Protein",100.0]]`);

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
