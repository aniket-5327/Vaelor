import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Gémellaire bergamote tonic",30.0,0.0,7.5,0.0,"Carbs",100.0],["Gmjolk",67.0,3.4,4.5,3.9,"Carbs",100.0],["Gmyrek - Bregenwurst",330.0,14.0,1.0,30.0,"Carbs",100.0],["GMD - Chipotle Chicken Cauliflow Rice - Sml",111.2,9.8,5.0,5.2,"Protein",400.0],["GMD Butter chicken large",134.4,11.2,10.2,5.0,"Protein",500.0],["GMD - Mary Me Chicken - Sml",158.2,12.2,12.0,6.2,"Protein",400.0],["GMD - Basa Masala - Sml",118.3,7.3,17.8,1.6,"Carbs",400.0],["GMD - Savoury Soy Chicken - Sml",115.3,10.2,12.1,3.3,"Protein",340.0],["GMD - Creamy Mexican Chicken Pasta",162.5,10.5,11.9,7.8,"Protein",400.0],["Gü Mangue Fruit de la passion",198.0,2.7,22.0,11.0,"Fruits",100.0],["Gmundner Berg Premium Käse",359.0,26.0,0.0,28.0,"Dairy",100.0],["Gmundner Milch - Gmundner Bergkäse",359.0,26.0,0.0,28.0,"Carbs",100.0],["Gmundner Berg Premium",359.0,26.0,0.1,28.0,"Carbs",100.0],["Gmunder Berg Premium - Meine Käsetheke - Meine Käsetheke",359.0,26.0,0.1,28.0,"Carbs",100.0],["Gmundner Bergpremium",359.0,26.0,0.1,28.0,"Carbs",100.0],["Gmundner Berg Premium - Berg Käse",359.0,26.0,0.0,28.0,"Carbs",100.0],["Gmundner Molkerei - Gmundner Berg Premium",359.0,26.0,0.0,28.0,"Dairy",100.0],["Gmb",545.0,9.1,63.6,27.0,"Carbs",100.0],["Gómez moreno - Queso",489.0,29.0,1.0,41.0,"Carbs",100.0],["Gmundner Milch - Käse",337.0,25.0,0.0,26.0,"Carbs",100.0],["GMS Meunerie, Gruau D’or - Farine de blé T45",342.0,11.5,71.5,1.1,"Beverages",100.0],["GMS Alimentaire - Dakatine",625.0,27.2,9.3,51.4,"Carbs",100.0],["GM Bio",357.0,17.0,1.6,32.0,"Dairy",100.0]]`);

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
