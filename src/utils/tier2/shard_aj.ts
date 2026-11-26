import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Ajinomoto - Potstickers",181.8,8.0,25.0,5.1,"Carbs",88.0],["AJISHIMA - SETO FUMI FURIKAKE",500.0,33.3,50.0,16.7,"Carbs",100.0],["Aji No Chinmi - Whole Milk",67.0,3.3,4.8,3.8,"Dairy",100.0],["Ajvar - hot/piquant",175.0,5.0,17.5,15.0,"Carbs",100.0],["Ajvar",83.3,0.0,10.0,3.3,"Carbs",100.0],["Ajinomoto - Tonkotsu Ramen",152.9,6.3,17.6,5.9,"Fast Food / Rest.",255.0],["Ajinomoto - Vegetable Chow Mein",172.5,4.7,27.1,5.1,"Vegetables",255.0],["Ajinomoto - Vegetable Yakisoba",160.8,4.3,27.1,3.9,"Beverages",255.0],["Ajinomoto - Yakitori Chicken w/Japanese-style Fried Rice",164.7,7.5,27.5,3.1,"Protein",255.0],["Ajinomoto - Yakisoba Japanese-Style Stir Fried Noodles with Crisp Vegetables & Savoury Sauce",176.5,5.9,27.8,4.7,"Beverages",255.0],["Ajinomoto - Pork & Chicken Gyoza Dumplings",195.4,6.9,18.4,10.3,"Protein",87.0,21.8],["Ajinomoto - Gyoza - Pork",206.9,6.9,19.5,11.5,"Protein",87.0],["Ajinomoto - Jumbo Chicken Shumai Dumplings",200.0,7.8,17.8,10.0,"Protein",90.0],["Ajinomoto - Hon-dashin katsuo dashi",228.0,25.0,31.0,0.5,"Carbs",100.0],["AJINOMOTO - TEPPANYAKI STYLE VEGETABLE FRIED RICE",196.1,3.5,31.8,5.5,"Vegetables",255.0],["Ajinomoto - Japanese Style Gyoza Pork & Chicken",195.4,6.9,18.4,10.3,"Protein",87.0],["Ajinomoto - Gyoza de style japonais",206.9,6.9,18.4,10.3,"Carbs",87.0],["aja - Rocas del cantabrico",525.0,15.7,54.3,27.3,"Carbs",100.0],["Ajvar mild",200.0,0.0,6.7,16.7,"Carbs",100.0],["Aji Amarillo & Habanero hot sauce",20.0,0.0,0.0,2.0,"Carbs",100.0],["Ajvar - Veggie Spread",112.0,1.6,15.4,4.8,"Protein",25.0],["Ajoblanco Artesano Fresco",129.0,2.3,4.4,11.0,"Carbs",100.0],["Aji",45.0,0.0,2.0,0.0,"Carbs",100.0],["Ajoar",106.7,0.0,13.3,6.7,"Carbs",100.0],["Ajwain cookies",340.9,6.8,68.2,18.2,"Snacks",100.0],["Ajo",105.0,6.2,19.0,0.0,"Carbs",100.0],["Ajos aliñados",37.0,3.2,2.7,1.0,"Carbs",100.0],["AJM, Sarl AJM - Terrine Forestière",395.0,15.3,0.4,36.8,"Carbs",30.0],["AJM, SARL AJM - Terrine de Chevreuil",395.0,15.3,0.4,36.8,"Beverages",30.0],["AJM, SARL AJM - Terrine au Roquefort - AJM",395.0,15.3,0.4,36.8,"Carbs",30.0],["AJM, SARL AJM - Terrine de Campagne",395.0,15.3,0.4,36.8,"Protein",30.0],["AJM, Sarl AJM - Terrine de Canard au poivre vert",395.0,15.3,0.4,36.8,"Protein",30.0],["AJM, sarl AJM - Terrine de Lapin",395.0,15.3,0.4,36.8,"Carbs",30.0],["AJM, Sarl AJM - Terrine aux Olives",395.0,15.3,0.4,36.8,"Protein",100.0],["AJM, Sarl AJM - TERRINE AUX CHÂTAIGNES",395.0,15.3,0.4,36.8,"Protein",30.0],["AJM, Sarl AJM - TERRINE A L'ECHALOTE",395.0,15.3,0.4,36.8,"Protein",30.0],["AJM, Sarl AJM - Terrine de Jambonneau",144.0,22.1,0.4,6.1,"Protein",30.0],["AJM, Sarl AJM - Jambon cuit Miche sans sel nitrité, ni conservateur ajouté",104.0,21.0,0.5,2.0,"Carbs",100.0],["Ajinomoto - Gyozas aux légumes",133.0,4.9,26.0,0.9,"Vegetables",80.0],["Ajinomoto - Gyozas aux crevettes",160.0,6.2,22.0,4.8,"Carbs",80.0],["Ajinomoto - Gyozas porc",225.0,7.5,18.0,13.0,"Carbs",100.0],["AJO knoblauch und kräutermarinade",90.0,4.5,10.7,2.2,"Carbs",100.0],["Ajinomoto - Shoyu Beef",185.0,8.3,31.0,2.7,"Protein",40.0],["Ajwa dates",357.0,3.0,86.0,0.4,"Carbs",100.0],["Ajfood - Burgery warzywne",170.0,4.0,21.0,7.4,"Fast Food / Rest.",130.0],["Ajinomoto - Gyoza légumes raviolis à poêler",133.0,4.9,26.0,0.9,"Carbs",100.0],["Ajo negro",160.0,9.3,29.4,5.0,"Carbs",100.0],["Ajinomoto - Vegetable Gyoza",128.0,6.3,23.0,0.5,"Vegetables",100.0]]`);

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
