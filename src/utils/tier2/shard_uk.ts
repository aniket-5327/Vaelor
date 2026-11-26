import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Ukrainian bread",235.9,9.8,43.0,1.3,"Beverages",100.0],["U - Knack supérieur",288.0,13.0,0.6,26.0,"Carbs",80.0],["Ukrainian salad",25.1,1.0,5.0,0.0,"Vegetables",100.0],["Ukrops - Light Chicken Salad",185.2,17.6,2.8,10.2,"Protein",108.0],["Ukrop’s - Potato salad",185.9,1.9,14.7,12.8,"Vegetables",156.0],["Ukrop's - Grilled Chicken Caesar Pasta Salad",253.3,11.3,14.0,17.3,"Protein",100.0],["Ukrops - Mini Cupcakes With Sprinkles",400.0,2.9,62.9,17.1,"Carbs",35.0],["Ukrop's Homestyle Foods Llc - Jalapeno Cheddar Cornbread",305.0,6.8,45.8,11.9,"Beverages",59.0],["Ukrop's Homestyle Foods Llc - White House Rolls, The Worlds Most Perfect Roll, Made In A Peanut-Free Bakery 0 Grams Of Trans Fat Per Serving",294.0,8.8,50.0,7.3,"Beverages",34.0],["Ukrops - Jumbo Oatmeal Raisin Cookie",424.2,7.1,68.7,14.1,"Snacks",99.0],["Ukrops - Cake",406.2,4.2,55.2,18.8,"Carbs",96.0],["Ukrop's - Sushi Philadelphia Roll",176.5,4.4,25.5,6.4,"Carbs",204.0,20.4],["U - Knack boyau naturel",310.0,12.8,0.5,28.5,"Carbs",100.0],["Łukow - Szynka Dojrzewajaca",161.0,26.0,0.5,6.4,"Carbs",100.0],["Łuków - Frankfurterki",259.0,15.0,1.7,22.0,"Carbs",400.0],["U - Knacks de poulet fumés au bois de hêtre",216.2,14.0,1.8,17.0,"Protein",70.0],["U - Ketchup nature flacon souple de 340g",93.0,1.3,21.0,0.5,"Vegetables",100.0],["U - Ketchup épicé flacon souple de 560g",91.0,1.2,21.0,0.5,"Vegetables",100.0],["U - Ketchup nature 560g",93.0,1.3,21.0,0.3,"Vegetables",100.0],["U - Ktipiti à base de fromage frais et poivron rouge grillé 200g",131.0,4.9,5.3,9.7,"Carbs",100.0],["U - Ketchup épicé flacon souple 560g",95.0,1.4,21.0,0.5,"Vegetables",100.0],["U - Ketchup nature flacon souple 340g",95.0,1.4,21.0,0.5,"Vegetables",100.0],["U - Kit pizza",207.1,6.3,32.3,5.5,"Fast Food / Rest.",100.0],["U - Kiwi Hayward - Barquette 4 fruits",53.0,1.1,9.4,0.7,"Beverages",100.0],["U - Kit'papillote",267.0,7.2,47.0,4.0,"Carbs",100.0],["U - Kit papillote ail et oignons",299.0,10.0,57.0,1.9,"Carbs",100.0],["U - Kit papillote à la paysanne",364.0,8.5,58.0,9.0,"Carbs",100.0],["U - Kit papillote à la marocaine",272.5,4.9,53.0,2.1,"Carbs",100.0],["U - Kit papillote curry et coco",261.0,7.4,52.0,1.6,"Carbs",100.0],["U - Kit papillote à la moutarde",310.0,12.0,38.0,11.7,"Carbs",100.0],["U - Ketchup nature allégé",60.0,1.5,12.0,0.5,"Vegetables",100.0],["U - Kit pizza pâte prête à dérouler avec sauce tomate paquet de 600g",210.0,5.0,32.0,5.7,"Beverages",100.0],["U - Kebab burger 155g",255.0,12.0,30.0,9.1,"Fast Food / Rest.",155.0],["U - Ketchup nature top up flacon souple 560g",93.0,1.3,21.0,0.5,"Vegetables",100.0],["U - Ketchup allegé 50% de sucre en moins 540g",53.0,1.5,10.0,0.0,"Vegetables",100.0],["U - Knacks Pur Porc - x4, 140g",257.0,11.0,1.5,23.0,"Protein",100.0],["U - Knacks Pur Porc - x6, 210g",257.0,11.0,1.5,23.0,"Carbs",100.0],["U - Knacks Pur Porc - x10, 350g",257.0,11.0,1.5,23.0,"Carbs",100.0],["U - Knacks Pur Porc - x20, 700g",257.0,11.0,1.5,23.0,"Carbs",100.0]]`);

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
