import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Ekibio, Primeal - Penne Blanche",360.0,11.0,73.0,2.0,"Beverages",100.0],["EKIEL 4:9 - FLOURLESS SPROUTED GRAIN BREAD",235.3,4.0,15.0,0.5,"Beverages",34.0],["Ekolo BIO guisantes finos al natural",50.0,4.5,7.2,0.1,"Carbs",100.0],["Ekoo",359.0,6.9,78.6,0.2,"Carbs",100.0],["EKIBIO - Mix’pain",365.0,5.9,74.8,1.7,"Beverages",100.0],["Ekibio, Le Pain des Fleurs - Tartines craquantes à la châtaigne",381.0,6.7,83.0,1.8,"Beverages",100.0],["Ekibio,Le pain des Fleurs - Tartines craquantes au sarrasin imp",388.0,13.4,75.0,2.8,"Beverages",100.0],["Ekone - Smoked oysters",211.6,18.8,20.0,7.1,"Carbs",85.0],["Ekia - Yaourt artisanal brebis",116.0,5.3,8.9,6.6,"Carbs",125.0],["Ekkovision - Whey Protein Berry Cheesecake",372.5,71.6,11.5,2.9,"Protein",34.9],["Ekkovision - Creatine",0.0,0.0,0.0,0.0,"Carbs",22.7],["Ekkovision - Creatine Monohydrate",0.0,0.0,0.0,0.0,"Carbs",5.0],["Ekkovision - Whey Protein Cinnamon Toast Crunch",366.2,73.2,11.3,4.2,"Protein",35.5],["Ekkovision - OB Mix Pre-Workout",0.0,0.0,0.0,0.0,"Carbs",21.9],["Ekkovision - Satori Face Off Pre-Workout",0.0,0.0,0.0,0.0,"Carbs",17.9],["Ekkovision - Optismal Preworkout 2.0",0.0,0.0,0.0,0.0,"Carbs",9.9],["Ekkovision - Ekkolyte Orange HU Edition",80.6,0.0,16.1,0.0,"Fruits",6.2],["Ekkovision - Dethroner",0.0,0.0,0.0,0.0,"Carbs",21.4],["Ekko - Black Cherry Creatine",0.0,0.0,0.0,0.0,"Carbs",7.5],["Ekkovision - EKKOLYTE",0.0,0.0,0.0,0.0,"Carbs",5.8],["Ekia yaourt citron",89.0,3.5,11.2,3.5,"Carbs",100.0],["Eko",359.0,6.9,78.6,0.2,"Carbs",100.0],["Ekobryggeriet - Nordic Tonic Moltebeere",34.0,0.5,8.1,0.1,"Beverages",200.0],["Ekonomik - Tahin Helva Kakaolu Halva mit Kakao",541.0,10.0,40.0,35.0,"Snacks",100.0],["Ekler",290.1,5.7,38.4,12.6,"Carbs",100.0],["Ekki - Jus d'orange",35.0,0.3,7.7,0.3,"Beverages",100.0],["Ekki - Smoothie fraise banane",44.0,0.5,9.7,0.5,"Beverages",100.0],["Ekki - Fresh Juice Carotte Pomme Orange",41.0,0.0,8.7,0.2,"Beverages",100.0],["Ekki - Bircher Mangue",196.0,5.0,20.1,9.8,"Carbs",100.0],["Ekki - Thaï chicken bowl",122.4,6.1,14.9,4.0,"Protein",345.0],["Ķekava - Cāļa Šķiņķi Sarkanajā Marinādē",167.0,12.0,1.0,13.0,"Carbs",100.0],["eko vedrine - crvsti jogurt",77.0,3.7,3.6,5.3,"Dairy",100.0],["eko vedrine - voćni jogurt trešnja-cokolada",124.0,3.3,16.8,3.4,"Dairy",100.0],["eko vedrine - domaći voćni jogurt stracciatella",130.0,3.2,15.9,5.9,"Dairy",100.0],["EkoPlaza - Volkoren Tarwe Gist Bus",205.0,7.6,39.0,2.0,"Carbs",100.0],["Ķekava - Karsti Kūpināta Puse Cāļa",155.0,19.0,0.5,8.6,"Carbs",100.0],["Ekoplaza - Biologische Kaas Oud 50+",425.0,27.2,0.0,35.3,"Carbs",100.0],["Ekopura",367.0,78.2,5.2,4.9,"Carbs",100.0]]`);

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
