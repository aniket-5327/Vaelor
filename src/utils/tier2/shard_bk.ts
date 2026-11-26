import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Bkyc Om - Giant Cous Cous",354.0,12.8,77.0,0.6,"Carbs",100.0],["Böklunder,Wiesn Schmankerl - Eisbeinfleisch in Aspik",127.0,20.0,2.0,5.0,"Protein",400.0],["Böklunder, Gebirgsjäger - Røget Salami",306.0,19.0,1.0,25.0,"Carbs",16.5],["Böklunder - Landbockwurst",250.0,12.0,1.0,22.0,"Carbs",72.0],["Böklunder - Bock-Würstchen",238.0,14.0,0.5,20.0,"Carbs",100.0],["Böklunder - Schinkenwürstchen ohne Darm",261.0,13.5,0.5,22.5,"Carbs",1.0],["Böklunder - Rost-Bratwurst",282.0,13.0,1.0,25.0,"Carbs",100.0],["Böklunder - Schinken Teewurst fein",302.0,16.0,1.0,26.0,"Carbs",100.0],["Böklunder - Feinste Leberwurst mit Schnittlauch",238.0,16.0,3.0,18.0,"Carbs",100.0],["Böklunder - Delikatess Geflügel-Fleischwurst",232.0,12.0,1.0,20.0,"Carbs",25.0],["Böklunder - Corned Beef",118.0,24.0,1.0,2.0,"Protein",100.0],["Böklunder - Noisette-Salami",399.0,24.0,1.5,33.0,"Carbs",100.0],["Böklunder - Schinken-Genuss zarter Saft-Kochschinken",115.0,21.0,1.0,3.0,"Carbs",20.0],["Böklunder - Genießer Salami",406.0,24.0,1.0,34.0,"Carbs",17.0],["Böklunder, Traditionelle Genüsse - Delikatess Sauerfleisch",125.0,17.0,3.0,5.0,"Carbs",100.0],["Böklunder - 6 saucisses viennoises",236.0,13.0,1.0,20.0,"Carbs",100.0],["Böklunder - Saucisse viennoise",540.0,30.0,1.0,46.0,"Carbs",100.0],["Böklunder - Salchichas de cerdo cocidas y ahumadas",245.0,13.0,1.0,21.0,"Carbs",100.0],["Böklunder - Genießer-Salami",415.0,24.0,1.0,35.0,"Carbs",100.0],["Böklunder - Schlachte-Mett Versch. Sorten",203.0,16.0,1.0,15.0,"Carbs",100.0],["BK, Carlsberg - Carlsberg 50 cl Carlsberg 5.0 DEGRE ALCOOL",40.0,0.5,2.3,0.0,"Beverages",500.0]]`);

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
