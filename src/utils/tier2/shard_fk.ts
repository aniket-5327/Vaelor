import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["FKS GmbH - Irischer cheddar",390.0,26.0,0.5,32.0,"Carbs",100.0],["FKB Viersen - Bärlauch REBELL",393.0,24.0,0.0,33.0,"Dairy",150.0],["FKS GmbH - Bauernkäse Kümmel",386.5,20.7,0.1,33.7,"Dairy",100.0],["FKS GmbH - Schnittkäse mit Paprika aus Bayern",387.0,20.7,0.1,33.7,"Dairy",100.0],["FKS GmbH - Schnittkäse mit Paprika",387.0,20.7,0.1,33.7,"Dairy",100.0],["FKS GmbH - Schweizer Gruyère AOP",400.0,27.0,1.0,32.0,"Dairy",100.0],["FKS - Maasdamer cremig",354.0,26.5,0.0,27.1,"Dairy",100.0],["FKS GmbH, Käse Rebellen - Bärlauch Rebell",393.0,24.0,0.0,33.0,"Dairy",100.0],["FKS GmbH - Schnittkäse mit Pfeffer",387.0,20.7,0.1,33.7,"Dairy",152.0],["FKS - Fourme d'ambert",331.0,21.0,1.1,27.0,"Dairy",100.0],["FKS - Käsezubereitung Pfirsich - Papaya - Orange",323.0,6.0,14.2,26.8,"Fruits",100.0],["FKS - Tomme Blanche",370.0,17.8,0.8,32.8,"Dairy",100.0],["FKS GmbH - Französischer Brie",300.0,20.0,1.0,24.0,"Dairy",100.0],["FKS GmbH, Käsespezialitäten - Französischer Brie Weichkäse 80% Fett i.Tr.",300.0,20.0,1.0,24.0,"Dairy",100.0],["FKS GmbH - Käsespezialitäten Französischer Brie",300.0,20.0,1.0,24.0,"Dairy",100.0],["FKS GmbH, Holland Master - Noord Hollander Cremig-Kräftig",404.0,25.8,0.0,33.7,"Dairy",100.0],["FKS GmbH - Irdischer Cheddar",390.0,26.0,0.5,32.0,"Carbs",100.0],["FKS Frischkonzept Service GmbH - Old Amsterdam",401.0,29.0,0.0,33.0,"Carbs",30.0],["FKS Frischekonzept - Old Amsterdam",401.0,29.0,0.0,33.0,"Carbs",35.0],["Fkfk",126.0,7.6,14.7,4.0,"Carbs",100.0]]`);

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
