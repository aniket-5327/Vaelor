import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["2 filets de poulet bio",111.0,25.0,0.5,1.2,"Carbs",100.0],["2 filets de poulet blanc",113.0,23.0,0.1,2.3,"Protein",100.0],["2 fines escalopes de dinde",112.0,25.0,0.0,1.2,"Carbs",100.0],["2 filets de poulet",213.0,28.9,2.1,9.9,"Protein",100.0],["2 filets poulet roti",148.0,24.0,0.0,5.8,"Carbs",100.0],["2 filets de poulet rôtis",148.0,24.0,0.0,5.8,"Protein",100.0],["2 filets de poulet ritis",149.0,23.0,0.5,6.2,"Protein",100.0],["2 FILETS DE POULET ROTI",148.0,24.0,0.0,5.8,"Protein",100.0],["2 Filets poulet rôti",149.0,23.0,0.5,6.2,"Carbs",100.0],["2 filets de poulets roti",149.0,23.0,0.5,6.2,"Protein",100.0],["2 filets de poulet roties",148.0,24.0,0.0,5.8,"Protein",100.0],["2 filets poulet rôtis",149.0,23.0,0.5,6.2,"Carbs",100.0],["2 filets de poulet rotis",148.0,24.0,0.0,5.8,"Protein",100.0],["2 filets poulet rotis",149.0,23.0,0.5,6.2,"Carbs",100.0],["2 Filet Poulet",138.0,20.0,0.0,5.9,"Carbs",100.0],["2 Filets poulet fermié",138.0,20.0,0.0,5.9,"Carbs",100.0],["2 filets de poulet fermier",112.0,25.0,0.0,1.3,"Protein",100.0],["2 Filet de poulet blanc",104.0,23.0,0.0,1.3,"Protein",100.0],["2 filets de poulet jaune",104.0,23.0,0.0,1.3,"Protein",100.0],["2 fondants au chocolat",410.0,6.7,41.0,25.0,"Carbs",100.0],["2 Free range British Chicken Breast Fillets",154.0,35.2,0.5,1.3,"Protein",100.0],["2 faux- filets persillés & savoureux",151.0,22.0,0.6,6.7,"Carbs",100.0],["2 faux filets",151.0,22.0,0.6,6.7,"Protein",100.0],["2 Faux-filets persillés & savoureux",151.0,22.0,0.6,6.7,"Carbs",100.0],["2focaccias au romarin",315.0,7.0,47.0,11.0,"Carbs",100.0],["2 filets de poulet blanc fermier élevé en plein air",105.0,24.0,0.0,1.0,"Protein",100.0],["2F Akaushi Beef - Wagyu Beef",258.9,19.6,0.0,21.4,"Protein",113.4],["2 feuilletés jambon emmental",287.0,8.5,21.0,19.0,"Dairy",100.0],["2 filets de cabillaud façon fish & chips",211.0,12.0,13.0,11.7,"Protein",100.0],["2 feuilles de chou farcies",84.0,3.2,5.1,5.0,"Carbs",100.0],["2 feuilletés volailles champignons",295.0,6.8,21.0,21.0,"Carbs",100.0],["2 filets de poulet traités en salaison et rotis",149.0,24.0,0.0,5.9,"Carbs",100.0],["2 Filets Poulet Plein Champ",138.0,20.0,1.1,5.7,"Carbs",100.0],["2 filets de poulet plein champ",138.0,20.0,1.1,5.7,"Protein",100.0],["2 filets poulet plein champs",138.0,20.0,1.1,5.7,"Carbs",100.0],["2 filets plein champ",138.0,20.0,1.1,5.7,"Carbs",100.0],["2 filet de poulet",95.0,21.0,1.2,0.6,"Protein",100.0],["2 filets pouket fermier bio",138.0,20.0,0.0,5.9,"Carbs",100.0],["2 filets de crocodile marinés au poivre",119.0,20.0,5.9,1.7,"Carbs",100.0],["2 filets marinés espelette",201.0,18.0,0.9,14.0,"Carbs",100.0],["2 Filets poulet jaune",120.0,26.0,0.5,1.8,"Carbs",100.0],["2 filets de poulet jne",108.0,24.0,0.5,1.2,"Carbs",341.0],["2 filets de crocodile marinés au curry",152.0,20.0,2.2,7.2,"Carbs",100.0],["2 filets de canard",0.0,0.0,0.0,0.0,"Carbs",100.0],["2 Filet de poulet rôtis",141.0,22.3,0.6,5.5,"Protein",100.0],["2 filets de poulets rôtis",141.0,22.3,0.6,5.5,"Protein",100.0],["2 fillet steaks",155.0,20.9,0.0,7.9,"Beverages",100.0],["2 Filets truite fumee",143.0,22.0,0.0,6.1,"Protein",100.0],["2 Feuilletés chèvre épinards",288.0,6.6,26.0,17.0,"Carbs",100.0]]`);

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
