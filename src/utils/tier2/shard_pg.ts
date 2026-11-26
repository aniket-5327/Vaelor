import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["P - Greek Yogurt",80.0,7.3,12.7,0.0,"Dairy",100.0],["Pågen - Krisprolls Grains Entiers",400.0,12.0,68.0,6.0,"Beverages",25.0],["P - Greek Vanilla",78.3,9.7,10.3,0.0,"Dairy",175.0],["Pågen - Energi",255.0,11.0,42.0,3.5,"Fast Food / Rest.",100.0],["PG - Merguez",260.0,14.0,4.0,20.0,"Carbs",100.0],["PG - Poulet au beurre",100.0,15.0,4.3,2.5,"Protein",140.0],["PG - Tourtière",268.2,13.4,16.8,17.3,"Carbs",179.0],["PG - Pâté au poulet",310.0,10.0,30.0,17.0,"Carbs",100.0],["PG - Paté à la viande Lac St-Jean",276.4,9.1,24.0,16.4,"Carbs",100.0],["PG sromboli - Pizza stromboli",210.0,10.0,27.0,7.0,"Fast Food / Rest.",100.0],["PG sauce Bar-B-Q",33.3,0.3,6.7,1.7,"Carbs",100.0],["PG - Plaisir gastronomique",233.3,8.9,20.6,12.8,"Carbs",180.0],["Pg - Salade 3 Fèves",120.0,5.0,19.0,3.5,"Vegetables",100.0],["PG Tips,Unilever - Pg Tips, Pyramid Tea Bags, Black Tea",0.0,0.0,0.0,0.0,"Beverages",3.0],["PG Coop - Haut De Cuisse De Poulet Avec Os",176.0,17.0,0.0,12.0,"Carbs",100.0],["PG-Kaas - Morbier, min. 45 % Fett i. Tr.",357.0,23.0,1.0,29.0,"Dairy",100.0],["PG-Kaas GmbH - Der Alte Gouda",414.0,26.5,0.1,34.5,"Dairy",100.0],["PG-Kaas - Brie Weichkäse, 50 % Fett i. Tr.",336.0,20.0,1.8,28.0,"Carbs",100.0],["PG-Kaas GmbH - Ziegenrolle",291.0,20.0,1.0,23.0,"Dairy",100.0],["PG-Kaas - Bergkäse",432.0,27.0,0.1,36.0,"Carbs",100.0],["PG-Kaas GmbH - Butterkäse rahmig",315.0,24.0,0.1,24.0,"Dairy",100.0],["PG-KAAS - Rahmkäse mit Rucola",380.0,22.9,0.1,32.1,"Carbs",34.0],["PG-KAAS - Trüffel Käse",386.0,21.0,0.1,34.0,"Carbs",100.0],["PG-Kaas GmbH - Provolone",365.0,24.0,2.0,29.0,"Dairy",25.0],["PG-Kaas GmbH - Rahmeolle Natur",375.0,24.0,0.4,31.0,"Carbs",16.0],["PG-Kaas - Leerdamer 40% Fett im Tr.",352.0,26.0,0.1,27.5,"Carbs",25.0],["PG-KAAS - Rahmkäse Bockshornklee",361.0,23.0,0.5,30.0,"Carbs",40.0],["PG-KAAS GmbH - Herzhafter Bauernhof Käse",347.0,26.0,0.5,27.0,"Dairy",100.0],["PG-KAAS GmbH - Rahmkäse Paprika & Kräuter",356.0,23.0,0.5,30.0,"Dairy",100.0],["PG-KAAS GmbH - Räucherrolle",271.0,18.0,5.6,20.0,"Carbs",100.0],["PG-KAAS GmbH - Mozzarella",290.0,22.0,1.5,22.0,"Carbs",100.0],["PG-Kaas GmbH - Ziegenkäse",393.0,25.0,0.1,32.0,"Dairy",100.0],["PG-KAAS - Bärlauch Käse",362.0,24.0,0.5,30.0,"Carbs",44.0],["PG Kääs - Kümmel Käse",361.0,23.0,0.5,30.0,"Carbs",100.0],["Pg-kaas - Österreichischer Bergkäse",432.0,27.0,0.1,36.0,"Dairy",100.0],["PG-KAAS - Aufschnitt Kümmelkäse & Gouda mild",368.0,22.8,0.1,30.4,"Dairy",100.0],["Pågen - Krisprolls wholegrain",397.0,12.0,70.0,6.2,"Carbs",13.0],["Pågen - JätteFranska (white bread)",269.0,7.8,50.0,3.7,"Carbs",46.0],["PG-Kaas - Ziegenrolle von Netto",291.0,20.0,1.0,23.0,"Dairy",100.0],["PG-KAAS GmbH - Wildblumen Rahmrolle",375.0,24.0,0.5,31.0,"Dairy",100.0],["PG-Kaas/NETTO - Elsässer Winzerkäse, 50 % Fett i. Tr.",327.0,20.0,1.0,27.0,"Carbs",100.0],["PG-Kaas GmbH - Estin",323.0,24.0,0.5,25.0,"Carbs",100.0],["PG KAAS GmbH NETTO - Kümmel Rahmkäse",361.0,23.0,0.5,30.0,"Carbs",45.0],["PG-KAAS GmbH - Brennnessel Rahmkäse",380.0,23.0,0.5,32.0,"Dairy",40.0],["PG-KAAS GmbH - Paprika Kräuter Rahmkäse",356.0,23.0,0.5,30.0,"Dairy",100.0],["PG-Kaas - Moosbacher, 45 % Fett i. Tr.",359.0,29.0,0.1,27.0,"Carbs",100.0],["Pågen - Krisprolls - petits pains suedois complets",390.0,12.0,67.0,6.5,"Beverages",100.0]]`);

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
