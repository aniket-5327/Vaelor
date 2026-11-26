import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Jfc - Tomoshiraga somen",345.0,9.1,72.7,1.8,"Beverages",55.0],["JFC - Soba",336.0,17.0,57.0,3.1,"Carbs",100.0],["Jfc International Inc. - Lychee flavor carbonated soft drink",40.0,0.0,9.5,0.0,"Beverages",200.0],["JFC Jappo Dashi Bonito Type Soup Stock",239.0,25.0,34.0,0.5,"Carbs",100.0],["J.Favrichon - Muesli croustillant nature avoine et riz",466.0,7.1,64.0,19.0,"Carbs",100.0],["JFG - Real Mayonnaise",714.3,0.0,0.0,78.6,"Carbs",14.0],["J.Favrichon - Muesli tradition raisin noisette amande",365.0,9.2,59.0,7.7,"Carbs",100.0],["JFC - Black Tiger Shrimp Tail on",50.0,12.0,0.0,0.0,"Protein",100.0],["J. Favrichon - Muesli Tradition Raisin Nousette Amande",365.0,9.2,59.3,7.7,"Beverages",100.0],["JFC INTERNATIONAL INC. - Edomae Roasted Seaweed Nori Bags",320.0,40.0,40.0,0.0,"Carbs",5.0],["J.Favrichon - Muesli bien-être",399.0,40.0,36.0,8.7,"Carbs",100.0],["J.FAVRICHON - crosty",408.0,11.0,59.0,12.0,"Beverages",100.0],["j.Favrichon - crosti pétales choc'",115.0,3.0,22.0,1.1,"Beverages",30.0],["Jfd jus frais developpement - Arachides grillés enrobés de sucre",532.0,15.0,55.0,28.0,"Carbs",100.0],["JFA, Jus de Fruits d'Alsace - Orange",40.0,0.0,10.0,0.0,"Beverages",330.0],["J FAVRICHON - Crosti cœur fondant au chocolat noisette",408.0,11.0,59.0,12.0,"Beverages",60.0],["J FAVRICHON - Muesli croustillant pomme et cannelle",426.0,8.4,66.0,13.0,"Beverages",45.0],["J FAVRICHON - Chocolat",469.0,9.8,62.0,19.0,"Beverages",45.0],["J FAVRICHON - Muesli Tradition - 4 céréales et 8 fruits",396.0,11.7,53.6,12.4,"Beverages",45.0],["J•Favrichon - Muesli croustillant Intensément tonifiant",431.0,6.7,71.0,13.0,"Beverages",45.0],["J FAVRICHON - Muesli Pépites et Flocons Cranberry & Chocolat Blanc",401.0,9.3,65.2,9.9,"Beverages",45.0],["J FAVRICHON - Cassis et graines gourmandes",428.9,10.9,64.4,11.6,"Beverages",45.0],["J FAVRICHON - Céréales croustillantes Chocolat & châtaigne",458.0,5.8,75.0,14.0,"Beverages",45.0],["J FAVRICHON - Flakes Figue & Cerise",356.0,6.5,75.8,1.6,"Beverages",45.0],["J FAVRICHON - Muesli simplement bienveillant",407.0,14.0,56.0,12.0,"Beverages",45.0],["J FAVRICHON - Cranberry & gingembre",412.0,7.1,69.0,10.0,"Beverages",45.0],["J FAVRICHON - Muesli Croustillant Grenade Et Cerise",444.0,7.6,67.0,14.6,"Beverages",100.0],["J.Favrichon - Mueseli tradition fruit rouge",368.0,11.0,68.0,4.1,"Beverages",100.0],["J FAVRICHON - Muesli croustillant noix de coco",486.7,7.1,55.6,24.4,"Beverages",100.0],["J FAVRICHON - Fruits & graines anciennes",444.0,11.0,59.0,17.0,"Beverages",45.0],["J FAVRICHON - Muesli Croustillant Nature avoine et riz",466.4,7.1,64.0,19.0,"Beverages",45.0],["J FAVRICHON - CROSTI COEUR FONDANT CHOCO NOISETTES",462.0,9.2,62.0,14.0,"Beverages",30.0],["J.Favrichon - Muesli lin et courge",465.0,11.0,58.0,19.2,"Beverages",45.0],["J.Favrichon - Muesli Traditionnel",352.0,8.5,62.0,5.9,"Beverages",100.0],["Jfd, La Passion du Verger bio - La Passion du Verger Jus de pomme trouble BIO la bouteille de 75",41.0,0.0,10.0,0.1,"Beverages",100.0]]`);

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
