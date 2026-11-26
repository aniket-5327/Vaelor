import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["2% Partly Skimmed Milk",52.0,3.6,4.8,2.0,"Dairy",100.0],["2 pains au chocolat pur beurre",385.0,7.0,42.0,21.0,"Snacks",100.0],["2 pains au chocolat bio/ 2 croissants",372.0,7.2,38.0,21.0,"Carbs",100.0],["2 Pains choco et 2 croissants",419.0,7.3,43.0,24.0,"Snacks",100.0],["2 pains au chocolat bio + 2 croissants bio",361.0,7.3,37.0,20.0,"Carbs",100.0],["2 Paris Brest",331.0,4.8,24.0,24.0,"Carbs",100.0],["2paves marines au 2poivres",116.0,20.0,0.5,3.6,"Carbs",100.0],["2 pavés marinés 2 poivres",116.0,20.0,0.5,3.6,"Carbs",100.0],["2 pavés marinés aux 2 poivres",116.0,20.0,0.5,3.6,"Carbs",100.0],["2 pavés marines echalote",110.0,20.0,0.7,3.1,"Carbs",100.0],["2 pavés marinés échalote",95.0,20.0,0.7,1.3,"Carbs",100.0],["2 Pavés marinés Echalote",95.0,20.0,0.7,1.3,"Carbs",100.0],["2 pavés marinés à l’échalote",110.0,20.0,0.7,3.1,"Carbs",100.0],["2 pavés attendris",119.0,20.0,0.5,4.3,"Carbs",100.0],["2 pieces attendries à griller",110.0,20.0,0.5,3.2,"Carbs",100.0],["2 pièces de bœuf attendri",119.0,20.0,0.0,4.3,"Carbs",100.0],["2 pavés à l'échalote",95.0,20.0,0.7,1.3,"Carbs",100.0],["2 pavés marinésaux poivres",120.0,19.0,0.9,4.5,"Carbs",100.0],["2 PAVÉS MARINÉS AUX POIVRES",116.0,20.0,0.5,3.6,"Carbs",100.0],["2 pavés marines au poivre",116.0,20.0,0.5,3.6,"Carbs",100.0],["2 pains au raisin",264.0,5.1,40.0,9.8,"Carbs",100.0],["2 pizzas jambon champignons",168.0,11.0,19.0,5.3,"Fast Food / Rest.",100.0],["2 Paves bio",113.0,23.0,0.0,2.3,"Carbs",100.0],["2 Pavés Tendres & Savoureux, BIO",113.0,23.0,0.0,2.3,"Carbs",100.0],["2 Pain choc beurre adp",461.0,8.2,43.0,29.0,"Carbs",100.0],["2 Pain au Chocolat (Bread with Chocolate)",327.0,7.8,42.9,24.6,"Snacks",100.0],["2 pavés",115.0,23.0,0.6,2.3,"Carbs",100.0],["2 paves tendres et savoureux",115.0,23.0,0.6,2.3,"Carbs",100.0],["2 panes au colin d’Alaska",199.0,12.0,19.0,7.9,"Carbs",100.0],["2pm - Onion Rings",551.0,6.0,53.0,35.0,"Vegetables",100.0],["2pure pea protein",390.0,76.7,6.7,6.7,"Protein",100.0],["2 Pure - Boujie Berry Protein Smoothie",400.0,56.0,42.0,0.0,"Protein",50.0],["2Pure Protein - Cafe Latte Protein Smoothie",309.1,49.1,25.5,0.0,"Protein",55.0],["2Pure - All Purpose Protein Flour",362.5,67.6,15.3,4.0,"Protein",176.0],["2% partly skimmed organic mil",52.0,3.6,4.8,2.0,"Carbs",100.0],["2 pilons de dinde enrobés de bacon - Cool&Simple",160.0,17.6,4.0,7.2,"Carbs",125.0],["2 Panés au colin d’Alaska",199.0,12.0,19.0,7.9,"Protein",100.0],["2 pavés d'autruche marinés aux cèpes",103.0,21.0,1.2,1.5,"Carbs",100.0],["2 pavés en Tournedos",208.0,20.0,0.5,14.0,"Carbs",100.0],["2 Panés végétaux",232.0,9.7,15.0,13.0,"Carbs",100.0],["2 Pavés de saumon",226.0,20.0,0.0,16.0,"Protein",100.0],["2 paves de saumon sans arrêtes",226.0,20.0,0.0,16.0,"Protein",100.0],["2 pavé de saumon",226.0,20.0,0.5,16.0,"Protein",100.0],["2 pavés de saumon sans arêtes",226.0,20.0,0.5,16.0,"Protein",50.0],["2 pepper lemon crumbed cutlets",135.0,20.7,1.7,4.9,"Carbs",100.0],["2 pavés de boeuf marinés",104.0,20.0,0.8,2.3,"Carbs",100.0],["2 pavés marinés charolais",104.9,20.0,0.8,2.3,"Carbs",100.0],["2 paupiettes de veau ficelées melon",231.0,19.0,0.5,17.0,"Fats & Nuts",100.0],["2 pavés de sanglier",125.0,25.3,0.3,2.5,"Carbs",100.0]]`);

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
