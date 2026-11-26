import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["2013 smarties",450.0,4.0,80.0,15.0,"Carbs",100.0],["20 Grains & Seeds",262.5,11.2,42.5,4.4,"Fats & Nuts",100.0],["200g Mini Beignet pomme x8",334.0,6.5,38.0,17.0,"Carbs",100.0],["20 croissants pur beurre",418.0,7.7,44.0,23.0,"Dairy",100.0],["20 navettes à garnir",300.0,5.4,37.0,14.0,"Carbs",100.0],["20 unicorn",380.0,0.0,92.0,0.0,"Carbs",100.0],["2023 one chip challenge",416.7,0.0,66.7,16.7,"Snacks",100.0],["20 MgHydroxytyrosol - Olivea Extra Virgin Olive",25.0,0.0,0.0,2.5,"Fats & Nuts",20.0],["20+Pro",497.0,29.0,24.0,29.0,"Protein",100.0],["Молницьке - Сметана 20% жиру",204.0,2.5,3.0,20.0,"Dairy",100.0],["200g, Villa Gusto - Tomatenmark",114.0,6.2,18.5,1.2,"Beverages",100.0],["20 mini croque-monsieur",177.0,10.7,16.5,7.2,"Dairy",100.0],["20577476 - Kroketten",145.0,2.2,22.0,4.8,"Carbs",100.0],["20 saucisses de volaille Halal crues",264.0,15.0,1.7,22.0,"Carbs",100.0],["20 merguez bœuf mouton bc 50g environ Conditionnes svide",286.0,12.0,1.0,26.0,"Carbs",100.0],["Пирятин, Молочний альянс - Сир твердий «Грація» 20% жиру",197.0,29.0,0.0,9.0,"Dairy",100.0],["20 Sachets The Vert Aromatisé Au Citron",7.0,0.0,0.4,0.0,"Carbs",100.0],["20 Mini feuilletés apéritifs",297.0,8.3,25.0,18.0,"Carbs",100.0],["20 crêpes jambon-fromage",170.0,6.6,17.0,8.2,"Carbs",100.0],["20 GOUGÈRES Comté et Emmental",387.0,16.0,19.0,27.0,"Dairy",100.0],["20 FEUILLETÉS AU SAUMON",329.0,12.0,21.0,22.0,"Snacks",100.0],["200G Assiette Hachis Parmentier Mouline Bledichef",82.0,3.3,12.0,2.1,"Protein",100.0],["20 Sucettes Au Jus De Fruits Congelés",74.0,0.5,19.0,0.5,"Fruits",100.0],["200G Salade Fruit De Mer",135.0,15.8,5.0,7.1,"Vegetables",100.0],["200G Salade De Poulpes",121.0,15.3,1.7,5.9,"Vegetables",100.0],["20 galettes charentaises chocolat",442.0,6.6,62.0,18.0,"Carbs",100.0],["20 oeufs de poules élevées en plein air",140.0,12.7,0.3,9.8,"Protein",100.0],["20 oeufs bio de poules élevées en plein air",143.0,12.3,0.7,10.2,"Protein",100.0]]`);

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
