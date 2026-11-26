import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["JTK Meat Ship - Canadian Crunchie Perch",233.3,12.0,24.7,10.0,"Carbs",150.0],["Jtm Foods Llc - Cherry Pie With Other Natural Flavors",345.1,2.7,51.3,14.2,"Carbs",113.0],["Jtm Foods Llc - Chocolate Pie",380.5,2.7,53.1,17.7,"Snacks",113.0],["Jtm Foods Llc - Pie",362.8,2.7,46.9,17.7,"Carbs",113.0],["Jtm Foods Llc - Eid Bites Mini Snack Pies",368.4,3.5,56.1,15.8,"Snacks",57.0],["Jättöne - Cartoonies 5 Pack",473.3,6.6,65.0,18.0,"Dairy",30.0],["JTM Foods - Big Texas Cinnamon Roll Snack Size",371.8,5.1,55.1,14.1,"Snacks",78.0],["JättenCater - CeasarWrap - kycklingfilé & Bacon",212.0,8.1,20.0,11.0,"Carbs",0.3],["JT’s Ice Cream",206.9,3.4,25.3,10.3,"Dairy",100.0],["Jütro - Tagliatelle mit Lachs",144.0,7.3,10.7,7.6,"Carbs",100.0],["Jütro - Breakfast Topper Früchtemischung",49.0,0.8,9.3,0.3,"Carbs",50.0],["Jütro, Taste of Asia - Chicken Biryani mit Sultaninen",131.0,6.4,13.6,5.0,"Protein",400.0],["Jütro, Taste of Asia - Gelbes Thai-Curry",130.0,9.5,11.8,4.7,"Carbs",400.0],["Jütro, Taste of Asia - Hähnchen süß-sauer",88.0,8.7,9.6,1.0,"Protein",100.0],["JT Global Foods Penny - Crispies",197.0,16.0,12.0,9.2,"Carbs",100.0],["JT Global Food - Hähnchen-Ecken Nacho-Style mit Dips",236.0,11.8,18.9,12.4,"Protein",100.0],["Jütro, Penny, Taste of Asia - Rotes Thai-Curry mit Hähnchen & Garnelen",106.0,6.3,9.7,4.2,"Protein",400.0],["Jütro - Letscho",24.0,0.7,3.9,0.5,"Carbs",100.0]]`);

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
