import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["LFE Water,Hydration LLC - Life Wtr pH balanced",0.0,0.0,0.0,0.0,"Beverages",100.0],["Lfc parts de flan x2 cuit",179.0,3.4,25.8,6.9,"Carbs",100.0],["Álfasaga ehf - Skyr mango & musli parfait",92.0,9.5,10.2,1.5,"Dairy",100.0],["Löffelbisquits",378.0,8.5,76.5,3.8,"Carbs",100.0],["Löffelbiskuits",370.0,8.7,74.0,4.0,"Carbs",100.0],["LFO - Saint Nectaire fermier",344.0,22.0,1.0,28.0,"Dairy",100.0],["LFW - Nussschinken",109.0,21.0,0.5,2.5,"Carbs",100.0],["LFW Ludwigsluster Fleisch- und Wurstspezialitäten GmbH & Co. KG - Pökel-Lachs (Kassler)",109.0,23.0,0.6,1.5,"Protein",150.0],["LFW Ludwigsluster Fleisch- und Wurstspezialitäten, tegut... BIO - Entrecôte mit Kräuter-Würzung (Bio)",212.0,19.0,1.0,15.0,"Carbs",292.0],["LFO BEDOUSSAC - Cantal Jeune AOP Lait pasteurisé",372.0,24.0,2.0,30.0,"Dairy",100.0],["LFO BESOUSSAC - Cantal Entre-Deux AOP pasteurisé",376.0,25.0,1.5,30.0,"Carbs",30.0],["L.Fassier - Crème de foie forestière",346.0,10.6,2.3,32.7,"Carbs",100.0],["LF, Sans marque - Camembert (21 % MG)",265.0,19.0,0.1,21.0,"Dairy",100.0],["LF, Sans marque - Fromage Carré",305.0,20.0,0.0,25.0,"Dairy",100.0],["LF, Lactalis Nestlé Ultra Frais, Sans marque - Fromage à pâte molle au lait de vache pasteurisé",268.0,22.0,0.0,20.0,"Dairy",100.0],["LF, Lactalis, Les Petits Amis - Fromage blanc fondu",312.0,8.5,2.0,30.0,"Dairy",100.0],["LF Prodif, Sans Marque - Brique de chèvre",279.0,18.0,0.1,23.0,"Dairy",100.0],["LF, Sans marque, Lactalis - Coulommiers (22 % MG)",274.0,19.0,0.0,22.0,"Dairy",100.0],["Lf - Batonnets brebis",296.0,10.0,28.0,16.0,"Carbs",100.0],["LF - Chaussée aux moines",305.0,20.0,0.0,25.0,"Dairy",100.0],["LF, Président - Camembert (21 % MG) Offre Économique",269.0,20.0,0.0,21.0,"Dairy",30.0],["LF, Lactalis - La Brique - offre spéciale",306.0,18.0,0.0,26.0,"Dairy",100.0],["LFFF - Guacamole extra",122.0,1.5,5.9,9.5,"Beverages",100.0]]`);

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
