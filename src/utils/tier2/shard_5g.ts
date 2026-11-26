import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["5% Greek yogurt",94.0,7.8,4.5,5.0,"Dairy",100.0],["5 gum",200.0,0.0,80.0,0.0,"Carbs",100.0],["5 Gum Watermelon",200.0,0.0,80.0,0.0,"Beverages",100.0],["5-Gewürze",282.0,9.1,24.0,6.7,"Carbs",100.0],["5 g Eiweiß 9 g Salz 1, 5 g davon Zucker 11, 6 g Hinweise zur Lagerung/Verwendung Zubereitungshinweis: Vor der Zubereitung Holzpiekser und Currypulver aus dem Bodenfach entnehmen! In der Mikrowelle: Folie mehrfach einstechen und bei 600 Watt ca. 2 Minuten erhitzen. Im Wasserbad: Geschlossene Packung im Wasserbad ca. 10 Minuten erhitzen - nicht kochen. Guten Appetit! Bei +2 °C bis +7 °C lagern. Produzentinfo Cux-Fleisch GmbH Präsident-Herwig-Straße 10-14 27472 Cuxhaven, Apfelsaftkonzentrat, Branntweinessig, Curry, Currypulver (enthält Senf). *QS-Ware Currywurst kann Spuren von Sellerie enthalten. Zusatzstoffe - mit Phosphat - enthält Stabilisatoren - enthält Stärke Allergene - enthält Senf oder daraus gewonnene Erzeugnisse - kann Spuren von Sellerie enthalten Nährwertangaben 100 g enthalten: Energie 929 kJ / 223 kcal Fett 15 g davon gesättigte Fettsäuren 6 g Kohlenhydrate 12, Currysauce 45% (Tomatenmark, Dextrose, Gewürze, Gewürzextrakte, Gewürzextrakte), Honig, Johannisbrotkernmehl), Kaliumjodat), Kräuter, Schweinefleisch* 85%, Speisesalz, Stabilisator (Diphosphate), Ursprungsland Deutschland Zutaten Bratwurst 55%, Verdickungsmittel (Guarkernmehl, Wasser, Zucker, jodiertes Speisesalz (Speisesalz, modifizierte Maisstärke - Saucisse cury",223.0,9.0,12.5,15.0,"Fats & Nuts",100.0],["5 Grain",302.0,13.0,45.0,7.0,"Carbs",100.0]]`);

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
