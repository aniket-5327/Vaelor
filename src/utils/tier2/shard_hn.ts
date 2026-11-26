import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Hénaff - Émincés de rognons sauce moutarde",149.0,16.0,2.0,8.5,"Carbs",100.0],["Hénaff - Pâté",257.0,17.0,0.5,21.0,"Protein",100.0],["HNGRY Protein - Raspberry Ripple Protein Powder",106.0,24.0,1.7,0.3,"Protein",30.0],["HNGRY Protein - Chocolate Protein Powder",116.0,23.0,2.3,1.5,"Protein",30.0],["hny. - Hny water",14.0,0.0,3.6,0.0,"Beverages",330.0],["Hünkar - Nuggets de poulet",180.0,14.0,8.8,9.4,"Carbs",100.0],["Hünkar - Mini feuilletés au fromage",350.0,9.1,32.9,14.9,"Snacks",100.0],["HNY+ - Honey Buzz 50",320.0,0.0,80.0,0.0,"Carbs",25.0],["Hénaff - Les Rillettes",406.0,16.0,0.5,38.0,"Protein",100.0],["Hénaff - Saucisse Nature",241.0,17.0,0.6,19.0,"Protein",100.0],["Hénaff - Le pâté Hénaff BIO",277.0,17.0,0.5,23.0,"Protein",100.0],["Hänchen mango",201.0,9.5,26.3,6.1,"Fruits",100.0],["Hänchen Minutenschnitzel - Hänchen",104.0,22.0,0.0,1.8,"Fats & Nuts",150.0],["Händchen Mediterraneo",86.0,3.4,10.8,2.0,"Carbs",100.0],["Hänchenbrüst",123.0,24.0,0.5,2.8,"Carbs",100.0],["Hänchensnack",260.0,13.0,1.5,23.0,"Snacks",100.0],["Hänchenfleischwurst",186.0,12.0,0.6,15.0,"Carbs",12.0],["Hänchen steak",111.0,19.0,2.0,3.0,"Beverages",300.0],["Hänchen Kassler-Schenkel",183.0,19.0,0.0,12.0,"Carbs",100.0],["Hänchenteile mit knochen",209.0,23.8,0.7,12.3,"Carbs",100.0],["Hänchen Schnitte Cordon Bleu Art",213.0,15.0,11.0,12.0,"Carbs",100.0],["hnos. bonel - Longaniza Fresca",226.0,11.8,2.9,18.6,"Carbs",100.0],["hnos. bonel - Picadillo de Ternera",226.0,11.8,2.9,18.6,"Carbs",100.0],["Hnos. García Miguel - Lomo De Cerdo Adobado",116.0,20.0,1.5,4.0,"Carbs",60.0],["Hänchen Nuggets",238.0,15.0,19.0,11.0,"Protein",100.0],["Hänchen mini Schnitzel",251.0,32.0,16.0,8.0,"Carbs",100.0],["Hénaff - Le Pâté Hénaff",257.0,17.0,0.5,21.0,"Protein",78.0],["Hénaff - Le Pâté de Foie",381.0,10.0,1.4,37.0,"Carbs",100.0],["Hénaff - Les Rillettes Hénaff, Pur Porc",421.0,15.0,0.5,40.0,"Protein",100.0],["Hénaff - Pate Porc Henaff 3 X 78G",277.0,17.0,0.5,23.0,"Protein",78.0],["Hénaff - Le pâté de porc Hénaff",277.0,17.0,0.5,23.0,"Protein",156.0],["Hénaff - L2 1X5Pate Porc Henaff Os,",277.0,17.0,0.5,23.0,"Carbs",100.0],["Hénaff - Pâté De Foie Hénaff - 1 / 6",354.0,10.0,2.0,34.0,"Carbs",100.0],["Hénaff - Le Pâté de Foie de porc au sel de guerande",381.0,10.0,1.9,37.0,"Protein",78.0],["Hénaff - Le Pâté de Campagne",349.0,12.0,3.3,32.0,"Protein",100.0],["Hénaff - Pâté de campagne au sel de Guérande",348.0,12.0,3.0,32.0,"Protein",78.0],["Hénaff - 2 Pates De Foie + 1 Pate De Campagne",381.0,10.0,1.9,37.0,"Protein",100.0],["Hénaff - Pate de jambon au goût fumé",330.0,14.0,1.1,30.0,"Carbs",100.0],["Hénaff - Le pâté de jambon",308.0,16.0,1.1,27.0,"Carbs",80.0],["Hénaff - LOT RILLETTES de PORC Hénaff",416.0,18.0,0.5,38.0,"Protein",78.0],["Hénaff - Langue de boeuf - Sauce madère au sel de Guérande",236.0,10.0,4.0,20.0,"Protein",100.0],["Hénaff - Langue De Boeuf Sauce Madère Henaff,",236.0,10.0,4.0,20.0,"Protein",100.0],["Hénaff - Langue de Bœuf Sauce Piquante au Sel de Guérande",141.0,12.0,3.0,9.0,"Protein",100.0],["Hénaff - Langue de Porc Sauce Piquante",146.0,12.0,2.0,10.0,"Protein",100.0],["Hénaff - Rillettes de thon au confit d oignons et au vinaigre de cidre",191.0,16.0,5.1,12.0,"Carbs",100.0]]`);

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
