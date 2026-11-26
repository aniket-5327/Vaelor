import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Iogo - Nano Frozen Yogurt Pops",90.0,2.0,18.0,1.0,"Dairy",50.0],["Iogo - Frozen Yoghurt Pop",90.0,2.0,18.0,1.0,"Carbs",50.0],["Iogo - Cherry Frozen Yogurt",117.0,3.2,21.3,2.1,"Dairy",188.0],["Iogurte nature",303.0,5.2,4.3,30.5,"Carbs",180.0],["Iogurte com pedaços de fruta",105.0,2.9,16.0,3.2,"Carbs",200.0],["IOGO Creamy Nature",110.0,7.0,8.0,4.0,"Dairy",175.0],["Io.genix - Iso zéro native",403.3,90.0,5.0,2.7,"Carbs",30.0],["Iogurte natural integral leite de ovelha",122.0,6.2,5.3,8.4,"Carbs",1.0],["Iogurte com preparado de mel",152.0,6.1,26.0,2.7,"Carbs",200.0],["Iodized refined salt",0.0,0.0,0.0,0.0,"Carbs",100.0],["iogo - Iögo nano tubes",83.3,3.3,13.3,1.7,"Carbs",100.0],["Iogo - Creamy Duo Yogurt",87.0,3.5,14.8,1.3,"Dairy",115.0],["Iogo Creamy Yoghurt",87.0,3.5,15.7,1.3,"Dairy",115.0],["Iogo",80.0,3.0,13.0,1.5,"Dairy",100.0],["Iogo Creamy Yogurt",80.0,3.0,13.0,1.5,"Dairy",100.0],["IOGO cremeux peche",85.7,3.4,14.9,1.4,"Dairy",100.0],["Iogo cremeux",85.7,3.4,14.9,1.4,"Carbs",100.0],["iogo - IOG0% Vanille",60.9,3.0,5.0,0.0,"Dairy",100.0],["Iogo - Olympus Iaurt Grecesc Cu Rodie",93.0,5.7,13.9,1.6,"Carbs",125.0],["IOGO - Greek Yogurt Plain 0% M. F.",57.1,10.3,2.3,0.0,"Dairy",100.0],["Iogo - Greek Yogurt Vanilla 2% M. F.",91.4,8.6,12.0,0.0,"Dairy",175.0],["Iogo fruit au fond",84.2,3.2,9.5,3.2,"Fruits",100.0],["Iogo fruit strawberry raspberry",140.0,6.0,17.0,5.0,"Dairy",100.0],["IOGO - Yogourt",80.0,3.4,12.6,1.4,"Carbs",175.0],["Iogurte s/lactose aroma morango",71.0,3.4,10.0,1.5,"Carbs",120.0],["ios Organic - 100% Juice",41.7,0.4,10.4,0.0,"Beverages",100.0],["ios Natural - Mango Juice",44.4,0.0,11.4,0.0,"Beverages",360.0],["IOS Natural - 100% Soursop",44.4,0.0,11.4,0.0,"Beverages",360.0],["Ios Organic - Organic Raspberry & Cabernet Preserves",333.3,0.0,86.7,0.0,"Fruits",15.0],["Iogurte de Morando - Carigut",71.7,1.1,14.1,0.9,"Carbs",200.0],["Iowa Smokehouse - Beef Sticks",392.9,17.9,3.6,35.7,"Protein",28.0],["Iowa Smokehouse - Cracked Black Pepper Beef Jerky",285.7,39.3,10.7,12.5,"Protein",28.0],["Iowa Smokehouse Country Style Bacon Meat Stick",333.3,26.2,0.0,26.2,"Carbs",42.0],["Iowa Smokehouse - Original Cheesy Smoked Beef Sticks",400.0,19.2,3.8,34.6,"Protein",100.0],["Iorgute patinho",98.7,3.4,13.3,3.5,"Carbs",150.0],["Iorgute morango",90.0,6.4,9.6,4.0,"Carbs",200.0],["Iogurte Neston",104.0,4.1,18.0,1.7,"Carbs",170.0],["Iogurte natural",67.9,4.2,5.5,3.2,"Carbs",165.0],["Iogurte natural integral",112.0,5.8,8.0,5.4,"Carbs",150.0],["Iogurte Delicari",55.3,2.1,5.7,2.8,"Carbs",170.0],["Iogurte desnatado",76.5,2.9,13.0,1.4,"Carbs",200.0],["Iomiom",362.0,14.0,56.0,6.0,"Carbs",100.0],["Iorgut Frutisis - Isis",128.0,2.5,22.0,3.3,"Carbs",150.0],["Iogurt natural",74.0,3.7,4.1,4.3,"Carbs",100.0],["Šišovic - Domaća Kobasica",327.0,19.6,0.9,27.2,"Carbs",100.0],["Iogurt Natural Cal Fruitós",78.0,4.5,7.0,3.8,"Fruits",100.0],["Iogurt desnatat",30.0,4.5,2.7,0.2,"Carbs",100.0],["Iogurt de maduixa",105.0,4.1,15.0,3.3,"Carbs",100.0],["Iogurt desnatat de llima i llimona",87.0,4.8,16.2,0.3,"Carbs",100.0],["Iogurte zero lactose frutas vermelhas",77.0,2.7,12.7,1.6,"Carbs",165.0],["Iogurte neston 3 cereais",63.0,2.4,11.0,1.0,"Carbs",200.0],["Iogirth natural",78.0,4.5,7.0,3.7,"Carbs",100.0]]`);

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
