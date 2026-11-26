import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["R.Porter’s - White Pudding Sausage",231.9,10.1,18.8,13.0,"Carbs",69.0],["Râpés de légumes",199.0,3.0,19.0,11.8,"Carbs",100.0],["Râpé pour galettes de pommes de terre",75.5,1.6,16.0,0.1,"Carbs",100.0],["Râpé emmental français",369.0,27.0,0.5,29.0,"Carbs",100.0],["Rps Pasta Company Hello Fresh - Egg fettuccine",287.9,10.6,54.0,2.0,"Protein",198.0],["Râpé végétal classique",281.0,3.0,23.0,20.0,"Carbs",100.0],["RPM Bakehouse - Italian Blue Plum & Sweet Clover Jam",233.3,0.7,60.0,0.0,"Snacks",15.0],["Rápé 3 fromages Les Croisés",334.0,25.0,2.0,25.0,"Carbs",100.0],["Râpé d'Auvergne",369.0,25.5,0.8,29.4,"Carbs",100.0],["Râpée forezienne",185.0,3.0,21.5,9.0,"Carbs",100.0],["Râpée de pommes de terre",255.0,4.6,24.7,15.2,"Carbs",100.0],["Râpé de Jambon Fumé",122.0,18.0,1.7,4.8,"Carbs",100.0],["Röpke - Französische Baguettesalami",388.0,23.0,3.6,32.0,"Carbs",100.0],["Râpé trio gourmand",351.0,26.0,1.0,27.0,"Carbs",100.0],["Râpé spécial pizza",334.0,25.0,2.3,25.0,"Dairy",100.0],["Râpé mix 3 fromages",349.0,26.0,8.0,26.0,"Dairy",30.0],["Râpe spécial cuisine",372.0,26.0,2.7,29.0,"Carbs",100.0],["Râpe végétal saveur mozzarella",281.0,3.0,23.0,20.0,"Carbs",100.0],["Râpé abondance aop",393.0,25.0,1.2,30.0,"Carbs",200.0]]`);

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
