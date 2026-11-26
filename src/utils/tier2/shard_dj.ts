import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Djiust proteins Frap puccino - Soy",358.0,69.0,10.0,3.4,"Protein",25.0],["Déjeunettes",281.0,9.0,55.0,2.0,"Carbs",100.0],["Déjeunette aux pralines",404.0,7.5,50.0,19.0,"Carbs",100.0],["Déjeuner viennoise",334.0,10.0,52.0,8.9,"Carbs",100.0],["Déjeunette viennoise",341.0,12.0,59.0,6.3,"Carbs",100.0],["Déjeunerons viennoise aux pépites de chocolats",277.0,8.0,45.0,6.8,"Carbs",100.0],["Déjeunette Viennoise Leclerc",291.0,8.4,51.0,4.4,"Snacks",100.0],["Djej",1.0,0.0,0.0,0.0,"Carbs",100.0],["Déjeunette",281.0,9.2,57.0,1.4,"Carbs",100.0],["DJ&A - Crispy Beetroot",121.0,1.5,18.4,3.5,"Carbs",35.0],["Djamila - Baklava amandes",429.0,7.7,65.0,15.0,"Carbs",70.0],["Déjeuner A.M - Hot Sauce",97.4,0.6,18.5,2.9,"Carbs",100.0],["D - Jalapeno Kettle Cooked Potato Chips",520.0,6.0,52.0,32.0,"Beverages",50.0],["DJ&A - Freeze Dried Mix Banana, Mango & Strawberries",366.7,3.3,83.3,3.3,"Fruits",30.0],["Dj&a pickle-licious - Cucumber crisps",400.0,6.7,73.3,8.3,"Beverages",30.0],["DJ&A - Pickle-licious Original Pickle Flavored Cucumber Crisps",400.0,6.7,73.3,8.3,"Snacks",30.0],["DJ Forry - 100% Natural Pomegranate Arils",63.7,0.9,14.2,0.0,"Beverages",100.0],["D.J. Forry - California Red Seedless Grapes",73.2,0.7,15.7,0.2,"Fruits",100.0],["DJ&A - Veggie Crisps",533.3,6.7,60.0,30.0,"Protein",30.0],["Djerdan - Spinach And Cheese Burek Rolls",213.3,8.7,24.7,8.7,"Dairy",150.0],["D JEUNETTES VIENNOISES",436.0,13.0,66.0,13.0,"Carbs",100.0],["Déjeunette viennoise nature",323.0,9.7,50.4,8.5,"Snacks",100.0],["Déjeunent viennoise x 4",304.0,9.9,52.0,5.3,"Carbs",100.0],["Djffu",112.0,10.2,9.5,3.3,"Carbs",100.0],["Djfkf",94.0,8.0,7.0,3.0,"Carbs",100.0],["Déjeunette pavot saumon crudités",200.0,10.0,26.0,5.9,"Carbs",100.0],["Déjeunette saveur",258.0,9.5,52.0,1.3,"Carbs",100.0],["Déjeuner.viennoise",250.0,8.3,44.0,4.5,"Carbs",100.0],["Déjeuner viennoiserie Auchan",277.0,11.2,31.4,11.6,"Snacks",100.0],["Djiwec Reis",71.0,1.3,10.9,2.5,"Carbs",100.0]]`);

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
