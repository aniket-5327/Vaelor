import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["30% Less Fat Provolone Sliced Cheese",272.7,27.3,0.0,18.2,"Dairy",100.0],["30 Chouquette",0.3,7.8,43.0,19.0,"Carbs",100.0],["30 oeufs frais",53.0,13.0,5.0,20.0,"Protein",100.0],["3099 Jerky - Teriyaki Jerky",169.6,29.0,8.7,1.9,"Carbs",100.0],["3099 Jerky - Garlic Jerky",165.4,26.2,10.9,1.7,"Carbs",100.0],["305 Squeezed - Orange Beet Juice",39.4,0.6,9.0,0.0,"Beverages",354.9],["3001299",48.5,0.4,7.0,2.2,"Carbs",227.0],["30 macarons à la Francaise",415.0,7.5,61.0,15.0,"Carbs",100.0],["30 mini feuilletés apéritifs",280.0,6.4,25.0,17.0,"Carbs",100.0],["30 boulettes au boeuf",208.0,14.0,3.5,15.0,"Protein",100.0],["30 oeuf frais",0.0,0.0,0.0,0.0,"Protein",100.0],["30 months Iberian ham",418.0,29.0,2.9,33.1,"Carbs",100.0],["30 Mini-feuilletés apéritif",275.0,6.1,26.0,16.0,"Carbs",100.0],["30 Tuorli - Panzerotti agli asparagi",255.0,13.0,32.0,7.4,"Protein",100.0],["30 Choquette pur beurre",300.0,9.0,23.0,20.0,"Carbs",100.0],["30 boulettes kefta aux épices",205.0,13.0,4.6,15.0,"Carbs",100.0],["3045431960155",389.0,0.0,96.0,0.0,"Carbs",100.0],["3073781216165",244.0,12.0,5.0,19.5,"Carbs",100.0],["30 French Lady Fingers",384.0,6.4,83.0,2.6,"Carbs",100.0],["30G Cranberry Orange Na",296.0,1.1,68.7,0.5,"Fruits",100.0],["30G Pepite Grenade Myrtille Na",340.0,1.0,79.0,0.8,"Carbs",100.0],["30 œufs frais calibre moyen",140.0,12.7,0.3,9.8,"Protein",100.0],["30G Barre Fraise Soyjoy",452.0,14.0,46.0,22.0,"Carbs",100.0],["300 G Brandade De Morue",136.0,6.0,7.0,9.0,"Protein",100.0],["30 minis feuilletés pur beurre",259.0,6.3,26.0,14.0,"Carbs",100.0],["30 mini feuilletés",278.0,5.7,24.0,18.0,"Snacks",100.0],["30 Boulettes deboeuf",235.0,16.0,7.0,15.0,"Carbs",100.0],["30 Boulettes au bœuf surgelées",206.0,13.0,3.6,15.0,"Protein",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
