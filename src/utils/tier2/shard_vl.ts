import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["V-love - Plant-based caprese",344.0,5.2,21.0,26.0,"Carbs",190.0],["Vlasic, Woodstock - Organic Kosher Baby Dill Pickles",18.0,0.0,0.0,0.0,"Snacks",28.0],["vlasic - Bread & Butter Chips",35.7,0.0,7.1,0.0,"Dairy",28.0],["vlasic - Kosher Dill Spears",0.0,0.0,0.0,0.0,"Beverages",28.0],["vlasic - Bread & Butter Spears",35.7,0.0,17.9,0.0,"Dairy",28.0],["vlasic - Kosher Dill Baby Wholes",0.0,0.0,3.6,0.0,"Snacks",28.0],["vlasic - Zesty Dill Spears",0.0,0.0,3.6,0.0,"Snacks",28.0],["vlasic - Kosher Dill Wholes",8.9,0.4,2.0,0.0,"Snacks",56.0],["Vlasic - Kosher dill baby wholes pickles imp",0.0,0.0,3.6,0.0,"Snacks",28.0],["Vlasic - Snack'mms Kosher Dill",0.0,0.0,3.6,0.0,"Beverages",28.0],["Vlasic - Stackers Bread & Butter",35.7,0.0,21.4,0.0,"Dairy",28.0],["vlasic - Sweet Gherkins",53.6,0.0,25.0,0.0,"Snacks",28.0],["vlasic - Ovals Hamburger Dill Chips",17.9,0.0,3.6,0.0,"Snacks",28.0],["Vlasic - Sweet Relish",100.0,0.0,20.0,0.0,"Beverages",15.0],["Vlasic - Old Fashioned Sauerkraut",5.0,0.0,1.0,0.0,"Beverages",28.0],["vlasic - Polish Sauerkraut",17.9,0.0,3.6,0.0,"Beverages",28.0],["vlasic - Sandwich Dill Chips",17.9,0.0,3.6,0.0,"Snacks",28.0],["V-Love - Beetroot pizza",184.9,6.5,25.7,5.4,"Fast Food / Rest.",370.0],["V-Love - Plant-Based Petit Biscuit Choco",507.0,4.6,67.0,24.0,"Snacks",100.0],["V-Love - The grated",282.0,2.0,27.0,17.0,"Carbs",100.0],["V-Love - Plant-Based Vegan Bloc",720.0,0.5,0.0,80.0,"Beverages",100.0],["V-Love - Vegi Cevapcici",190.0,18.0,3.8,10.0,"Carbs",240.0],["V-Love - Plant-Based The Classic",266.0,1.0,18.0,20.0,"Carbs",180.0],["V-Love - Mandel Caramel",97.0,2.1,11.0,5.0,"Carbs",150.0],["V-Love - Planted-Based Skyr Style Creamy Lemon",81.0,6.0,9.0,2.2,"Dairy",170.0],["V-Love - Hafer Drink",53.0,1.0,8.0,1.7,"Beverages",100.0],["V-Love - Spätzli Fini",133.0,5.1,25.0,1.0,"Beverages",200.0],["Vlasic - Cornichons cachers",16.7,0.0,0.0,0.0,"Carbs",30.0],["Vlasic - Cornichons cachers à l'ail Vlasic Snack'mms",210.5,17.5,35.1,4.4,"Snacks",30.0],["Vlasic - Pickle Balls",500.0,5.4,64.3,25.0,"Carbs",56.0],["Vlees salade",299.0,8.5,2.9,28.0,"Vegetables",30.0],["Vlassic - Deli Style Pickles",17.9,0.0,3.6,0.0,"Carbs",28.0],["V-Love - Skyr Style cream",81.0,6.0,9.0,2.2,"Dairy",170.0],["V-Love - Choco nuts",590.0,4.3,49.0,41.0,"Snacks",100.0],["V-love - Planted-based Skyr Style Cream Lemon",81.0,6.0,9.0,2.2,"Dairy",170.0],["vly - no milk today - vly Haselnuss",61.0,3.8,5.2,2.7,"Dairy",100.0],["V-Love - Coconut myrtille",103.0,0.8,8.3,7.3,"Dairy",100.0],["Vly, Vlyfoods - Vly No Milk Today",53.0,3.5,2.8,3.1,"Dairy",100.0],["V-love - Plant based schnitzel escalope scaloppina",252.0,6.8,28.0,12.0,"Carbs",240.0],["Vla dessert duo",102.0,3.4,14.2,3.4,"Carbs",100.0],["Vleesbroodje",153.9,18.0,0.0,9.1,"Carbs",100.0],["V-Love - Plant-Based The Melty Mix",261.0,2.0,17.0,20.0,"Dairy",100.0],["Vloer berglander",269.0,12.0,41.0,5.0,"Carbs",35.0],["Vleeschmeesters - Scharrel Kippenboutfilet",129.0,18.6,0.5,5.9,"Carbs",100.0],["Vleessalade",424.0,9.5,2.1,42.0,"Vegetables",20.0],["Vloerbrood dubbel donker",245.0,13.4,38.9,2.5,"Carbs",35.0],["V-Love - Plant-Based Delicious Pieces",169.0,25.0,9.9,2.5,"Carbs",100.0],["Vlaskaas",436.0,27.0,0.0,34.0,"Dairy",100.0],["Vlove - Asia noodle salad",131.0,7.6,15.0,4.1,"Fast Food / Rest.",250.0]]`);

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
