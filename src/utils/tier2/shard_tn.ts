import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Tnuva - Go Peach by Yoplait",111.8,2.9,20.6,1.5,"Carbs",170.0],["Tnt - Rice pudding",280.0,7.0,70.0,0.5,"Carbs",65.0],["Tnuva to Go - Pudding",107.0,10.0,12.0,2.0,"Carbs",120.0],["Tnova - Cottage",95.0,11.0,1.5,5.0,"Carbs",80.0],["Ténébrions séchés",458.3,58.3,16.7,16.7,"Carbs",100.0],["Tónica - Tonica Kombucha",18.0,0.4,4.0,0.0,"Carbs",250.0],["tnt - cheese sorbet",85.1,1.6,13.3,3.2,"Dairy",188.0],["Tnt - Dandoufu",70.6,5.9,1.2,4.1,"Carbs",85.0],["Tnt - Crispy Peanuts",220.0,8.0,27.0,9.0,"Beverages",2.0],["Tnt - Green TEA CAKE",314.3,7.1,30.0,18.6,"Beverages",70.0],["TN Food - Rice Meal Salted Caramel",366.0,8.4,77.0,2.7,"Carbs",100.0],["TN Food - Pastazero",305.0,55.0,12.3,4.0,"Beverages",100.0],["Tnfoof - Muesli fruit forest and dark chocolate",387.0,20.0,48.0,11.0,"Snacks",100.0],["TN Naturals - Hydra+ Performance",230.0,0.0,57.4,0.0,"Carbs",100.0],["Tnfood - Nocciala",655.0,13.8,6.1,64.1,"Carbs",100.0],["TNFood - ALBUME D'UOVO",50.0,10.2,1.2,0.5,"Carbs",100.0],["TNOGAL - MIX CLÁSICO SALADO",486.0,17.0,42.0,33.0,"Vegetables",30.0],["Tánoor Bakery - Flatbread",317.6,9.4,61.2,2.9,"Carbs",85.0],["Tnt - Beef Ribeye Roll",202.0,21.0,0.5,12.0,"Protein",100.0],["TNUVA - Pasteurized Process Cheese Wedges",300.0,13.3,0.0,26.7,"Dairy",100.0],["T-Nutrition - Creatine Monohydrate",0.0,0.0,0.0,0.0,"Fats & Nuts",5.0],["Tnuva - Aprikosen",60.0,3.3,5.0,5.0,"Beverages",100.0],["Té nero deteinato",1.0,0.0,0.2,0.0,"Carbs",100.0],["Tönnies - Schweine-Krustenbraten",204.0,18.0,1.0,14.0,"Carbs",100.0],["Tönnies - Schweinefilet mit Kopf ohne Kette, zum Braten",119.0,23.0,0.0,3.0,"Protein",100.0],["Tönnies - Schweine Nacken Ohne Knochen",198.0,18.0,0.0,14.0,"Carbs",100.0]]`);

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
