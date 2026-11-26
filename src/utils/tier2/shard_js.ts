import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["J.SAINSBURY - BRITISH DRURY LANE HAM",141.0,22.1,0.7,5.3,"Carbs",37.0],["J. Skinner - Really Raspberry Danish",320.0,4.0,46.0,14.0,"Fruits",50.0],["J. Skinner - sweet rolls strawberry",269.2,6.6,65.7,5.8,"Snacks",78.0],["J.SAINTSBURY - DRURY LANE HAM",141.0,22.1,0.7,5.3,"Carbs",100.0],["JS Danish Raisin Whirl 2 Pack",405.0,4.5,48.3,20.9,"Carbs",100.0],["J scott - Cream cheese rangoons 3 pieces",317.6,8.2,32.9,16.5,"Dairy",85.0],["Jésuite crème pâtissière",333.0,4.4,40.0,17.0,"Carbs",100.0],["Jésuite D'Antan",300.0,3.0,37.0,14.0,"Carbs",100.0],["Jésus cuit bloc",240.0,13.2,0.2,20.9,"Carbs",100.0],["Jésuites crème pâtissière",279.0,3.7,33.0,14.0,"Carbs",100.0],["Jésuites à la crème",275.0,3.7,33.0,14.0,"Carbs",100.0],["Jésuite creme pâtissière",279.0,3.7,33.0,14.0,"Carbs",100.0],["Jésus cuit",242.0,14.0,0.9,20.0,"Carbs",100.0],["Jésus cuit boyau naturel",240.0,16.0,0.8,19.0,"Protein",100.0],["Jsp - Lasagne",162.0,8.4,11.0,9.4,"Carbs",100.0],["Jshara",514.0,9.0,58.8,26.3,"Carbs",100.0],["JST WRK ENERGY - ENERGY DRINK",0.0,0.0,0.0,0.0,"Beverages",354.9],["J S",181.8,27.3,0.0,10.9,"Carbs",100.0],["J Scott - Cream Cheese Rangoons",317.6,8.2,32.9,16.5,"Dairy",85.0],["Jsbs",2.0,1.0,2.0,2.0,"Carbs",100.0],["Jsp - California saumon cheese",171.0,13.0,24.3,5.0,"Dairy",100.0],["Jésuite crème",415.0,6.7,31.0,29.0,"Carbs",100.0],["Jésuite",277.0,3.8,34.0,14.0,"Carbs",100.0],["Jsp - Pizza",213.0,9.3,25.1,7.9,"Fast Food / Rest.",100.0],["Jsjsa",195.0,16.0,11.0,9.6,"Carbs",100.0],["Jésuite pâtissier",278.0,37.0,33.0,14.0,"Carbs",100.0],["JS Meats - Chicken & Mushroom Sausage",147.0,15.2,1.9,8.8,"Protein",80.0],["Jésus pistaché",333.0,15.2,0.0,30.2,"Carbs",100.0],["Jésus sec Traditionnel",271.0,25.0,6.0,19.0,"Carbs",100.0],["Jésuites",279.0,3.7,33.0,14.0,"Carbs",100.0],["Jésus de Morteau IGP",351.0,20.0,1.0,25.0,"Beverages",100.0],["Jésus Lorrain fumé 120g pré emballé",245.0,22.0,1.0,17.0,"Carbs",100.0],["Jésus de lyon",364.0,28.8,2.4,26.6,"Carbs",100.0],["Jsp - Nectar Ananas",50.0,0.4,12.0,0.0,"Beverages",100.0]]`);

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
