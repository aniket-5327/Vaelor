import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Råsaft appelsin",44.0,0.6,10.0,0.5,"Carbs",500.0],["RSP - AminoLean Energy",0.0,0.0,0.0,0.0,"Beverages",9.0],["RSP - protein Brownie",210.0,16.0,20.0,9.0,"Protein",53.0],["Rsp - TRUFIT",372.1,58.1,20.9,7.0,"Carbs",43.0],["RSP TRUEFIT - Grass fed whey",357.1,59.5,21.4,7.1,"Protein",42.0],["résine des vosges",385.0,0.5,96.2,0.5,"Snacks",100.0],["Rösti zum braten",132.0,4.0,13.3,6.6,"Beverages",100.0],["Rösta - Milde Bohne",396.6,14.4,40.2,15.4,"Beverages",100.0],["Rösti-Médaillons",163.0,2.8,21.0,7.1,"Carbs",100.0],["Rösti Tarte",200.0,4.5,16.7,12.3,"Carbs",100.0],["Rösti frites",180.0,1.8,21.0,9.2,"Carbs",100.0],["Röschen-Trilogie",27.0,2.8,2.3,0.0,"Carbs",100.0],["Rösti - Minnig",180.0,2.0,21.0,9.0,"Carbs",100.0],["Rústico 100%",257.0,11.0,46.0,1.5,"Carbs",100.0],["Rústico sin sal añadida",253.0,12.0,45.0,1.7,"Carbs",100.0],["Rösti",111.0,2.0,17.0,3.5,"Carbs",100.0],["Rösti Burger aux patates douces",128.0,2.8,18.0,4.1,"Fast Food / Rest.",100.0],["Rösti-Ecken",159.0,2.1,21.0,7.0,"Carbs",100.0],["Rösti Pom'Lisse 600g",170.0,2.1,21.0,8.0,"Carbs",100.0]]`);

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
