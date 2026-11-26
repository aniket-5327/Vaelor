import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["J-Basket - Saba-Kabayaki Seasoned and Broiled Mackerel",160.0,19.0,7.1,6.1,"Fats & Nuts",100.0],["J Basket - Wasabi seaweed",500.0,20.0,20.0,40.0,"Beverages",100.0],["J-Basket - Korean BBQ",187.5,0.0,37.5,0.0,"Carbs",16.0],["J-Basket - DRIED BONITO FLAKES SOFT KATSUOBUSHI",250.0,100.0,0.0,0.0,"Protein",100.0],["J-Basket - Seaweed Salad Wakame",70.6,1.4,12.7,2.5,"Vegetables",141.7],["J-basket - Instant Udon",150.9,3.9,32.6,0.5,"Carbs",205.5],["J-Basket - Shrimp Chips",533.3,3.3,66.7,26.7,"Protein",30.0,0.9],["J-basket - Black Konjac Cake",5.9,0.0,2.4,0.0,"Carbs",85.0],["J-Basket - White Konjac Yam Cake",0.0,0.0,2.4,0.0,"Carbs",85.0],["J Basket - TAKOYAKI GRILLED WHEAT CAKES WITH OCTOPUS",222.2,4.4,17.8,1.7,"Carbs",90.0,30.0],["J Basket - Crunchy Furikake",400.0,20.0,40.0,20.0,"Carbs",5.0],["J-basket - Snow Crab Combo Meat",70.6,15.3,0.0,0.6,"Carbs",85.0],["J Basket - Black Konjac Yam Noodle",11.8,0.0,2.4,0.0,"Fast Food / Rest.",85.0],["JB - MOSTAZA",94.0,2.1,16.8,1.3,"Carbs",5.0],["J Basket - Mangue",88.0,0.8,12.0,4.0,"Carbs",188.0],["J Basket, JFC International - Sushi Ginger",16.7,0.0,3.3,0.0,"Carbs",30.0],["J-basket insant boba kit",263.2,1.1,58.9,2.1,"Carbs",100.0],["JBS USA Food Company - Ground Beef",303.6,15.2,0.0,26.8,"Protein",100.0],["J-Basket - Green tes ice cream",122.3,1.6,13.8,6.4,"Dairy",188.0],["J-Basket - Red Bean Ice Cream",122.3,1.6,17.0,5.3,"Dairy",188.0],["JB TORCHON DD",144.0,20.0,0.0,6.9,"Carbs",100.0],["Jbn cuit sup vpf bbc U saveurs",199.0,21.0,0.6,12.0,"Carbs",144.0],["JBS Food Canada - Lean Ground Beef",210.0,20.0,0.0,15.0,"Protein",100.0],["JBC Nutrition - ISO Whey Lean Whey Protein Powder",376.7,80.0,4.3,4.7,"Protein",30.0],["JB Jerky - Pineapple Serrano",160.7,28.6,3.6,3.6,"Fruits",28.0],["JBS Canada - Organic Lean Ground Beef",214.0,18.8,0.0,15.2,"Protein",100.0],["JB's TREK - Protein Flapjacks peanut butter",487.0,18.0,46.0,25.0,"Protein",50.0],["J. Bank's - Spring Rolls avec légumes",189.0,3.3,25.0,7.7,"Carbs",100.0],["JBB - Frankfurterki Klasyczne",249.0,14.0,2.7,20.0,"Carbs",40.0],["JBB - BOCZEK Z BECZKI",278.0,13.0,0.5,24.0,"Carbs",100.0],["JBB Bałdyga - Kiełbasa Bez Osłonki",272.0,13.0,0.5,24.0,"Carbs",100.0],["Jbb Baldyga - Serdelki Drobiowe",195.0,10.0,4.5,15.0,"Carbs",63.0],["JBB Bałdyga - Polanki",283.0,13.0,1.0,25.0,"Protein",100.0],["JBB - Filusie",232.0,9.5,2.8,20.0,"Carbs",28.0],["JBB - Kiełbasa Gospodarska",188.0,17.0,0.5,13.0,"Carbs",100.0],["JBB - Wedzok ustrzycki",130.0,20.0,1.1,5.0,"Carbs",100.0],["Jbb - Parowki",275.0,13.0,1.3,24.0,"Carbs",100.0],["JBB - Mortadela",227.0,8.5,4.8,19.0,"Carbs",100.0],["JBB - Kielbasa z Szynki Bez Osłonki",285.0,1.9,10.0,25.0,"Carbs",100.0],["JBB - Kiełbasa Z Szynki Bez Osłonki",297.0,12.0,1.0,27.0,"Carbs",110.0],["J.B - Crémant D'alsace",74.0,0.1,2.4,2.4,"Beverages",100.0],["JBB Bałdyga - Parówki z szynki Zero-E",276.0,14.0,0.5,24.0,"Carbs",100.0],["JBB - Kiełbasa Swojska Jbb",249.0,14.0,0.5,21.0,"Carbs",100.0],["JBB - Podwawelska Złota",219.0,15.0,1.0,17.0,"Carbs",100.0],["Jbb - Saucisse polonaise podwawelska dorée",197.0,14.0,1.0,15.0,"Carbs",83.0],["JBB - Kiełbasa śląska",235.0,12.0,1.1,20.0,"Carbs",100.0],["JBB - Kaszanka",176.0,8.7,12.0,10.0,"Carbs",110.0],["Jbb - Soucisse kabanosy",440.0,19.0,2.9,39.0,"Carbs",240.0],["JBB Baldyga - Kielbasa Zwyczajna",306.0,11.0,1.8,28.0,"Carbs",200.0],["Jbb - Cielaszki",243.0,12.0,3.1,20.0,"Carbs",100.0],["JBB - Frankfurterki Parzone",249.0,14.0,2.7,20.0,"Carbs",100.0],["JBB - Kiełbasa bez osłonki",272.0,13.0,0.5,24.0,"Carbs",700.0]]`);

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
