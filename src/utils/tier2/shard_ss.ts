import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Sésame et sea salt",411.0,1.8,63.0,11.0,"Carbs",100.0],["Sésamo tostado molido bio",565.0,17.0,26.0,48.0,"Carbs",100.0],["Sésame au miel au Quinoa rouge",514.3,17.1,40.0,31.4,"Carbs",100.0],["Süsse Cillisose für huhn",121.0,0.0,30.0,0.0,"Carbs",100.0],["Sésame brun biologique",600.0,16.7,23.3,50.0,"Carbs",100.0],["S. S. F. , Fresh Egg Noodle, 10.5 Ounce",261.0,10.4,54.2,0.3,"Protein",100.0],["Ssf Noodle King Lobster Soup Noodles 70G",390.0,19.7,55.1,10.1,"Fast Food / Rest.",100.0],["S&S - Big Italy Wrap",221.7,13.2,25.9,13.7,"Carbs",221.0],["S&S Chef Salad w/ Ranch",134.2,6.5,3.5,9.6,"Vegetables",260.8],["S&S - Southwest Chicken Wrap",182.2,8.7,24.2,4.0,"Protein",252.0],["Sésame cake",401.5,6.7,26.7,33.3,"Carbs",100.0],["S&S - Cooked Salmon w/Skin",202.8,20.3,0.0,13.2,"Protein",113.4],["Sésamo real - Tahine Cacau",608.0,17.0,31.0,46.0,"Carbs",15.0],["Sésamo tostado de cultivo ecológico",573.0,17.8,23.5,49.7,"Carbs",100.0],["Sésame Biscuit ROLLS",500.0,9.4,57.8,25.8,"Snacks",100.0],["Sésame Miel",629.0,22.0,23.0,45.0,"Carbs",100.0],["초립동이 - Ssamjang",200.0,0.0,40.0,0.0,"Carbs",5.0],["Sésame dofus",445.0,13.0,55.0,18.0,"Carbs",30.0],["S Sens - Green Tea",100.0,10.0,0.0,2.0,"Beverages",100.0],["S Sens - Green Tea Mint Lemon",4.0,0.3,1.0,0.0,"Beverages",100.0],["S Sens - Apple & Raspberry Herbal Tea",200.0,0.0,66.7,0.0,"Beverages",100.0],["S Sens - Strawberry & Mandarine",133.3,0.0,66.7,0.0,"Fruits",100.0],["Ssense, S Sens - Peach & Passionfruit",3.0,0.0,1.0,0.0,"Beverages",1.5],["S Sens - Verbena & Orange",0.0,0.0,0.0,0.0,"Fruits",100.0],["S Sens - Mint Lemon 10",200.0,6.7,66.7,0.0,"Carbs",100.0],["Sésame",575.0,17.5,22.5,50.0,"Beverages",100.0],["SS Frutas - Croustillees de plantain",541.2,1.0,57.0,25.0,"Carbs",100.0],["SS FRUTAS Imports inc. - Croustille de plaintain épicé",529.4,1.2,67.1,29.4,"Carbs",100.0],["Ss Frutas - Croustilles de plantain",527.0,1.8,67.3,29.0,"Snacks",100.0],["SS Frutas Imports - Croustille de plantain",520.0,2.0,68.0,26.0,"Carbs",50.0],["SS Frutas - Croustilles patates douces",520.0,1.3,66.7,26.7,"Carbs",100.0],["Sésame Snaps - sesame snaps candy",514.3,11.4,51.4,28.6,"Beverages",35.0],["Sésame snaps",514.0,11.4,54.3,28.0,"Carbs",100.0],["SS Sandwich Club - Bacon Baguette",230.2,11.0,33.0,6.5,"Fast Food / Rest.",100.0],["Sésame bars",510.0,12.0,56.9,24.3,"Carbs",100.0],["Süssrahm-butter",748.0,0.6,0.7,82.3,"Dairy",100.0],["SSA, Sans marque, Saveurs De Nos Regions Lidl - Véritables Knacks d'Alsace",270.0,13.0,0.6,24.0,"Carbs",100.0],["Sésame riegel mot honig",535.0,17.0,32.0,37.0,"Carbs",100.0],["Süssstoff flüssig",1.0,0.0,0.0,0.0,"Carbs",100.0],["Sésamo tostado",382.0,25.0,56.0,2.5,"Carbs",100.0],["Süssli,Château - Milk Jumbo",562.0,9.1,51.3,35.1,"Dairy",100.0],["Sésame décortiqué Sésamo descascarillado",631.0,28.0,4.7,54.0,"Carbs",100.0],["Sésame bio non pelées",596.0,21.0,10.0,50.0,"Carbs",100.0],["Süsskartoffel Pommes",142.0,1.9,16.5,6.8,"Carbs",100.0],["Sésame grillé",525.0,7.1,50.0,32.0,"Carbs",100.0],["Sésame Doré 100G",622.0,20.0,6.5,54.0,"Carbs",100.0],["Sésame doré",622.0,20.0,9.5,54.0,"Carbs",100.0],["sésame chocolat",471.0,10.0,60.0,20.0,"Carbs",100.0],["Ss Gluten Petit Sable Lait 200G",462.0,6.2,68.0,18.0,"Carbs",100.0],["Sésame blanc",646.0,25.0,4.5,56.1,"Carbs",100.0]]`);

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
