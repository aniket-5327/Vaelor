import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Y.S. ECO BEE FARMS - RAW HONEY",285.7,0.0,81.0,0.0,"Snacks",21.0],["Y. S. Organic Bee Farms - Organic raw Honey",60.0,0.0,17.0,0.0,"Snacks",21.0],["Y S Eco Bee Farms - Fresh Bee Pollen Whole Granules",354.0,17.0,55.0,5.7,"Carbs",100.0],["Y.s. eco bee farms - Bee Pollen whole granuels",300.0,20.0,60.0,0.0,"Carbs",5.0],["¿Y si? de Bouquet - Postre de manzana asada con naranja y plátano",55.1,0.8,11.6,0.1,"Beverages",100.0],["Ysonut - Proteinefine",478.0,30.0,40.0,22.0,"Protein",100.0],["Ysonut - Dynovance Biscuits Vanille Socle Chocolat Boite De 8",375.0,32.7,10.5,17.5,"Snacks",100.0]]`);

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
