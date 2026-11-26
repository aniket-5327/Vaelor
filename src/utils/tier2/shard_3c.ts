import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["3 croutes a pizza",22.2,0.6,3.4,0.4,"Fast Food / Rest.",100.0],["3 Crown - Peppermint Leaves Herbal Tea",57.6,3.5,5.3,0.8,"Beverages",1.5],["3 céréales",35.0,0.5,8.1,0.5,"Carbs",100.0],["3 croissants + 3 pains chocolat + 3 pains raisin",330.0,5.9,40.0,16.0,"Carbs",100.0],["3 croissants aop + 3 pains choco aop",414.0,7.5,43.0,23.0,"Snacks",100.0],["3croissants+3pains Choco",386.0,6.7,41.0,21.0,"Carbs",100.0],["3 citricos",36.0,0.0,8.2,0.0,"Carbs",100.0],["3 Croissants + 3 pains choco",442.0,9.5,46.0,24.0,"Snacks",100.0],["3. Corações - Cappuccino",435.0,11.0,70.0,11.0,"Carbs",20.0],["3 CORAÇÕES Café Torrado e Moído Fort Pacote",2.0,0.1,0.0,0.0,"Beverages",5.0],["3 corações - Cappuccino pronto",122.0,8.3,17.0,2.3,"Carbs",260.0],["3 chocolats musli croustillant bio",213.0,4.5,27.0,9.0,"Carbs",100.0],["3 croissant 3 chocolatine 3 pains raisin",297.0,1.0,40.0,12.0,"Carbs",100.0],["3 cheesecakes caramel salé & sirop d'érable",275.0,3.4,37.8,11.9,"Dairy",100.0],["3 croquette",388.0,24.0,2.1,32.0,"Carbs",100.0],["3 Chefs - Mustard",169.2,8.6,27.7,2.8,"Carbs",325.0],["3 Chefs - Rice Beef Gratin",113.8,5.8,15.7,3.1,"Protein",325.0],["3 Chefs - Dijon & Maple Salmon, Green Beans & 7 Grain Rice",132.3,6.8,16.6,3.7,"Protein",325.0],["3 Chefs - Mexican Rice & Black Beans",123.1,4.6,24.6,0.6,"Carbs",325.0],["3 Chefs - Crepinette",175.4,10.2,31.4,1.8,"Carbs",325.0],["3 Chefs - Pork Tenderloin, BBQ Sauce, Vegetables & Rice",86.2,5.5,13.8,0.8,"Protein",325.0],["3 Chefs - Chicken & Vegetable Casserole",126.2,6.8,22.2,1.4,"Protein",325.0],["3 Chefs - Linguini With Cream, Smoked Salmon, Pepper & Green Onion",147.7,8.3,25.2,1.2,"Protein",325.0],["3 Chefs - Mac & Cheese, Butternut Squash & Pulled Pork",169.2,8.6,23.1,5.5,"Protein",325.0],["3 Chefs - Ultra Fit Sautée Beef & Vegetables",64.6,8.3,5.8,0.9,"Protein",325.0],["3 Chefs - Ultra Fit Turkey Breast, Green Squash, Legumes & Cranberries",141.5,15.7,16.9,1.1,"Carbs",325.0],["3 Chefs - Steak haché & oignons en sauce, haricots verts & purée",150.8,11.4,17.8,3.7,"Beverages",325.0],["3 Chefs - Seafood, Cheese & White Wine Risotto",160.0,7.1,18.2,6.5,"Dairy",325.0],["3croissants+3chocolat AOP",386.0,6.7,41.0,21.0,"Carbs",100.0],["3COINS - ヴァッフェル 宇治抹茶",484.0,6.8,70.0,20.0,"Carbs",25.0],["3 chocolat Chunk",511.0,5.5,59.0,28.0,"Carbs",100.0]]`);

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
