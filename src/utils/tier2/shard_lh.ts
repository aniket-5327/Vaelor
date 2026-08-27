import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["L'huile d'olive vierge extra",800.0,0.0,0.0,90.0,"Fats & Nuts",100.0],["L’Hercule de Charlevoix",433.3,26.0,0.0,26.7,"Carbs",100.0],["L’huile adulte",900.0,0.0,0.0,100.0,"Fats & Nuts",100.0],["L... - HYDRATE",109.1,0.0,18.2,0.0,"Carbs",5.5],["L’huile bébé - 5 huiles",900.0,0.0,0.0,100.0,"Fats & Nuts",100.0],["L'Helvète Bio",1.0,0.2,0.3,0.0,"Carbs",100.0],["L'HACIENDA DEL SABOR - Guacamole",182.0,1.6,5.1,17.0,"Beverages",100.0],["L'herboriste N°95",1.0,0.1,0.2,0.0,"Carbs",100.0],["L'Hirondelle, SAF - Levure de boulangerie",111.0,15.0,4.5,1.8,"Carbs",100.0],["L'harmonieux aux baies de Goji",430.0,6.1,55.7,20.0,"Carbs",100.0],["L’Héritier -Guyot - Crème de Cassis de Dijon Noir de Bourgogne",0.0,0.0,0.0,0.0,"Beverages",100.0],["LHT - Le Bouchon (29% MG)",277.0,18.0,3.4,21.0,"Dairy",100.0],["L'Héritage de Carillan - Cabernet Sauvignon Pays d'Oc Rouge",660.1,0.0,0.0,0.0,"Beverages",100.0],["L'Héritage de Carillan - Cinsault et Grenache Pays d'Oc 2011 IGP Bio L'Héritage de Carillan",71.5,0.0,1.6,0.0,"Beverages",100.0],["L\\\\'héritage de Carillan - vin de pays de la cité de Carcassonne",302.0,3.7,40.0,14.0,"Carbs",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
