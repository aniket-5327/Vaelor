import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["K toast",389.0,44.0,8.0,15.0,"Beverages",100.0],["Ktipiti",151.0,2.6,4.6,11.2,"Carbs",100.0],["KTC - Pepperoni Pizza",239.5,5.2,14.5,5.2,"Fast Food / Rest.",324.0],["Ktc - Creamed coconut",604.0,5.6,6.4,65.0,"Dairy",100.0],["Ktipiti extra",151.0,6.9,4.3,11.2,"Carbs",100.0],["Köttkultur - Toulouse",260.0,15.0,0.7,21.0,"Carbs",240.0],["Äkta - Grekisk Yoghurt",58.0,10.0,4.5,0.0,"Dairy",100.0],["K-toos",500.0,3.3,73.3,20.0,"Carbs",100.0],["Kéto Brownie",26.6,0.8,4.3,2.3,"Carbs",100.0],["Ktm Services Inc. - Sweet Potato Chips",444.0,3.7,74.1,16.7,"Snacks",27.0],["K & T Foods Ltd - Cuttlefish paste",104.0,9.6,8.8,4.0,"Protein",125.0],["Ktown - Dukboki",150.0,3.0,29.5,2.0,"Carbs",200.0],["K-Town Bakeshop - Seaweed Flavored Crackers",466.7,6.7,73.3,16.7,"Snacks",30.0],["Ktown - Crispy Coconut",500.0,0.0,75.0,20.0,"Fats & Nuts",20.0],["KTown - Dukboki snack",466.7,6.7,73.3,16.7,"Snacks",30.0],["Ktown - Mochi",188.2,0.0,49.4,0.0,"Carbs",42.5,42.5],["ktc - minced ginger paste",83.0,1.0,12.0,3.0,"Beverages",100.0],["Kétchup Heinz",112.0,1.1,26.9,0.0,"Vegetables",100.0],["Kétchup Heinz sin sal",130.1,1.0,31.1,0.1,"Vegetables",100.0],["Köttbullar an Rahmsauce",132.0,8.0,5.5,8.7,"Carbs",100.0]]`);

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
