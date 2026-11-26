import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Südtiroler speck",284.0,30.0,0.5,18.0,"Carbs",100.0],["Südzucker - Puderzucker Südzucker",400.0,0.0,100.0,0.0,"Carbs",100.0],["Südzucker - Sucre vanillé",395.0,0.0,98.0,0.0,"Snacks",100.0],["Südzucker - Krümelkandis",399.0,0.0,99.8,0.0,"Snacks",100.0],["S&D - Apero du monde",512.0,14.8,42.4,30.5,"Beverages",100.0],["SDS - Onsen Cake",310.0,7.0,33.7,15.3,"Carbs",30.0],["Søder Garden - Ginger thins",454.5,6.1,72.7,15.2,"Carbs",33.0],["Sødergården - Almond Cake",404.0,11.4,30.0,26.0,"Snacks",50.0],["Södergården - Suomalainen mustikka",46.0,0.6,8.8,0.3,"Beverages",100.0],["Sødergården - Mixed liquorice",363.0,3.4,82.5,2.2,"Carbs",100.0],["S&D Puzzone Di Moena DOP",365.0,24.2,1.0,29.8,"Carbs",100.0],["Südtiroler Speck g.g.A Gran Terre - Speck Alto Agile IGP",284.0,30.0,0.5,18.0,"Carbs",100.0],["Südzucker - Fein Zucker",400.0,0.0,100.0,0.0,"Snacks",6.0],["Südzucker - Puderzucker",400.0,0.0,100.0,0.0,"Snacks",100.0],["Südzucker - Gelier Zucker 2plus1",403.0,0.0,98.0,0.0,"Snacks",100.0],["Südtiroler Speck g.g.A. - Speck Alto Adige",284.0,30.0,0.5,18.0,"Carbs",100.0],["südtiroler speck - speck",321.0,28.0,0.5,23.0,"Carbs",100.0],["Südbayerische Fleischwaren - Puten Brustfilet",106.0,23.0,0.0,1.6,"Carbs",100.0],["Südzucker - Puda Puderzucker",400.0,0.0,100.0,0.0,"Snacks",100.0],["Süddeutsche Truthahn - Puten-Hackfleisch",144.0,16.0,0.0,8.9,"Carbs",100.0],["Süddeutsche Truthahn AG - Putenflügel",107.0,22.5,0.0,1.8,"Carbs",100.0],["Südamerikanisches rinder-steak",170.0,18.0,1.0,10.0,"Beverages",100.0],["Südfleisch - Leberkäse",260.0,13.0,0.5,23.0,"Carbs",100.0],["Südtiroler alpenspeck",271.0,31.0,0.8,16.0,"Carbs",100.0],["SDRB, Sans marque - Tripes",110.0,19.0,0.4,3.6,"Carbs",100.0],["SDRB, Sans marque - Tripes à la tomate",133.0,19.0,0.8,6.0,"Protein",100.0],["Séduction de la Beaugravière",0.0,0.0,0.0,0.0,"Carbs",100.0],["SDB Traiteur - Bouchées à la Reine",248.0,7.7,22.0,14.0,"Carbs",150.0]]`);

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
