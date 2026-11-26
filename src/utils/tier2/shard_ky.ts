import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Köytad - Kayseri Manti",258.0,11.0,44.0,4.3,"Carbs",100.0],["Kyknos - Tomato and Kalamata olive pasta sauce",64.0,1.6,4.8,3.6,"Vegetables",125.0],["Kyknos - Tomato Paste",100.0,3.3,20.0,0.7,"Vegetables",100.0],["Kyong Gin - White Rice",355.6,4.4,80.0,0.0,"Carbs",45.0],["Kyalin cake chocolat et orange",379.0,29.0,25.5,21.0,"Fruits",100.0],["Kyalin framboos granaatappel",353.0,34.1,13.6,13.2,"Carbs",100.0],["Kyalin gaufrettes moka",468.0,46.2,13.8,25.4,"Carbs",100.0],["Kyckling Spett Chilli & Ingefära",140.0,18.0,3.0,6.0,"Carbs",200.0],["Kyckling kebab",140.0,18.0,4.9,5.0,"Carbs",200.0],["Köytad - Tavuk sosis",204.0,12.0,7.0,15.0,"Carbs",100.0],["Kyoto Rose jun",12.8,0.0,3.2,0.0,"Carbs",100.0],["Kyoord - High-phenolic Olive Oil",800.0,0.0,0.0,93.3,"Fats & Nuts",15.0],["KYSU - Superior Rice Cracker Snack Mix",405.0,7.5,77.5,7.5,"Snacks",40.0],["KYSU - White Buckwheat Groats",340.0,14.0,72.0,3.0,"Carbs",50.0],["Kyong Gime - Medium Grain Rice",355.6,4.4,80.0,0.0,"Carbs",45.0],["Kyanos blue",285.0,47.5,0.0,0.0,"Carbs",100.0],["KYOWA HAKKO - XYIENCE 20g Protein Bar",323.5,29.4,45.6,10.3,"Protein",68.0],["Kysu - Cocoa Soy Crispies",362.5,52.5,32.5,3.8,"Carbs",40.0],["KYBU - Plantain CHIPS",535.7,3.6,60.7,32.1,"Snacks",28.0],["Kyunu - Thai Shrimp Tom yum noodle soup",256.1,19.5,39.0,3.0,"Protein",82.0],["Kyunu Chicken And Black Garlic Noodle Soup",256.1,19.5,39.0,2.4,"Protein",82.0],["Kylemore Abbey",331.0,0.5,82.0,0.5,"Carbs",100.0],["Kyllinge inderfilet",114.0,23.0,1.0,2.0,"Carbs",150.0],["Kyoto - Sushi",170.0,7.1,23.3,5.4,"Carbs",100.0],["Kyoyu 18 pièces",194.0,6.0,28.0,6.1,"Carbs",100.0],["Kylling lårfilet havsalt &pepper",177.0,20.0,3.4,9.3,"Carbs",100.0],["Kyckling Bröstfile - Kronfågel",120.0,23.0,0.5,2.0,"Carbs",100.0],["KyR pappa reale",98.0,3.7,11.0,4.3,"Dairy",100.0],["Kyr yoghurt",108.0,3.1,16.0,3.5,"Carbs",100.0]]`);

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
