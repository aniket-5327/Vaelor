import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["6 cookies",504.0,4.5,60.0,27.0,"Snacks",100.0],["6 croissants",392.0,7.0,48.0,18.7,"Carbs",100.0],["6 ct slider buns",304.0,7.1,48.2,8.9,"Beverages",56.0],["6ct - 4\\" french rolls",246.0,8.8,47.4,1.8,"Beverages",57.0],["6 Cannelloni with ricotta cheese, mozzarella & sauce",119.2,5.6,12.9,5.0,"Dairy",100.0],["6 crepes maison",212.0,6.1,33.0,6.0,"Carbs",100.0],["6 crêpes de froment",365.0,8.8,56.0,11.0,"Carbs",100.0],["6 croissants et 6 p.chocolat",462.0,10.0,50.0,24.0,"Carbs",100.0],["6 croissants pur beurre",450.0,8.0,47.0,25.0,"Dairy",100.0],["6 cookies chocolat chunk",432.0,6.2,69.0,14.0,"Snacks",100.0],["6 cookies 3 chocolat",432.0,6.7,69.0,14.0,"Snacks",100.0],["6 croissant 6 pain au chocolat",392.0,6.9,41.0,22.0,"Snacks",100.0],["6 chipolatas + 6 merguez",144.3,19.6,2.4,6.0,"Snacks",100.0],["6 COOKIES TRIPLE CHOC",477.0,5.1,58.0,25.0,"Snacks",100.0],["6 chipolatas supérieures",183.0,17.0,0.5,9.4,"Snacks",100.0],["6 crêpes a la paysanne",133.0,7.7,18.0,3.1,"Carbs",100.0],["6 crêpes nature",190.0,6.2,36.0,2.2,"Carbs",100.0],["6 crêpes+2 offertes",205.0,6.6,37.0,3.2,"Carbs",100.0],["6 Éclairs Chocolat décongelés",243.0,4.9,30.0,11.0,"Snacks",100.0],["6ct bolillo rolls baked in store",250.0,8.8,48.5,2.2,"Beverages",68.0],["6 Crêpes maison",244.0,7.8,30.6,9.4,"Carbs",100.0],["6 chipolatas",221.7,16.0,16.8,10.7,"Snacks",100.0],["6 crêpes fraîches au froment",310.0,8.0,51.0,8.0,"Carbs",100.0],["6 crêpes bio au sucre",247.0,5.3,37.7,8.0,"Carbs",100.0],["6 coupes dessert nappées aux cacao",495.0,6.0,64.0,23.0,"Carbs",100.0],["6 crepes natures",273.0,6.8,46.0,6.7,"Carbs",100.0],["6 crêpes fraîches",264.0,5.8,34.6,6.5,"Carbs",100.0],["6 croissants 6 chocolatine au tournesol",387.0,6.9,40.0,22.0,"Carbs",100.0],["6 cheese burgers",255.0,12.0,26.0,11.0,"Dairy",100.0],["6 crêpes moelleuse bio",248.0,6.0,36.5,9.2,"Carbs",100.0],["6 classic crisps",530.0,6.7,55.7,30.2,"Carbs",100.0],["6 chipolatas Toulouse aux herbes",203.0,16.4,0.8,14.9,"Snacks",100.0],["6 CHIPOLATAS TOULOUSE",203.0,16.4,0.8,14.9,"Snacks",100.0],["6 Cherry Bakewells",410.0,3.4,67.0,14.0,"Carbs",100.0],["6 cuisses de poulet",216.0,18.0,0.5,16.0,"Protein",100.0],["6 chipolatas curry",237.0,15.8,1.4,18.6,"Snacks",100.0],["6 champignons farcis",172.0,7.4,2.3,14.3,"Beverages",100.0],["6 éclairs cafe choco decongeles",239.0,3.1,30.0,11.0,"Carbs",100.0],["6 chocolate filled crepes",478.0,6.1,60.0,22.0,"Snacks",100.0],["6 éclairs",243.0,4.9,30.0,11.0,"Carbs",100.0],["6 Choix farcis",97.0,7.3,2.7,5.9,"Carbs",100.0],["6 chipo / merguez",280.0,13.0,1.0,25.0,"Snacks",100.0],["6Confiture à La Framboise (50%)",201.0,0.5,48.0,0.5,"Beverages",100.0],["6 cheeseburgers",241.0,10.0,29.0,9.0,"Dairy",100.0],["6 Coquilles Saint-Jacques Sauce Chardonnay",110.0,7.3,4.7,6.6,"Carbs",100.0],["6 Coupes à garnir parfum chocolat",475.0,5.5,68.8,18.8,"Carbs",100.0],["6 chipolatas aux herbes",287.0,12.0,1.3,26.0,"Snacks",100.0]]`);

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
