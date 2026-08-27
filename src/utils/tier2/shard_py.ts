import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["Pyung Hwa Food Co. Ltd. - Acorn Jelly",40.0,0.0,10.0,0.0,"Carbs",100.0],["Pynty - Chicken Chunk",270.0,18.0,12.0,17.0,"Protein",100.0],["Pyramid - Organic Tahini",714.3,21.4,10.7,64.3,"Dairy",28.0],["Pyrenees vache",343.0,1.6,0.5,27.0,"Carbs",100.0],["Pyrene vache brebi",380.0,22.0,1.0,32.0,"Carbs",100.0],["Pyrenees melange etchola",380.0,22.0,1.0,32.0,"Carbs",100.0],["Pyrénées tomme noire",350.0,20.0,1.8,29.0,"Carbs",100.0],["Pyrenees vache/brebis",380.0,22.0,1.0,32.0,"Dairy",100.0],["Pyrenees croute noir IGP",346.0,22.0,1.5,28.0,"Carbs",100.0],["Pyrénées pur brebis",404.0,23.0,1.5,34.0,"Carbs",100.0],["Pyramids - Protein Chips",450.0,11.0,69.0,13.4,"Protein",15.0],["Pyramid Bar",562.5,6.2,59.4,31.2,"Snacks",32.0],["Pyure - Stevia Blend Organic",0.0,0.0,0.0,0.0,"Carbs",12.0],["Pyure, Poured - Organic Stevia Extract Powdered Sweetener",0.0,0.0,0.0,0.0,"Snacks",100.0],["Pyttipanna Kyckling, Pfannengericht Mit Kartoffeln. ..",149.0,5.6,15.0,7.4,"Carbs",100.0],["Pyttipanna kyckling",149.0,5.6,15.0,7.4,"Protein",100.0],["Pyrénées - Brebiou",305.0,15.0,0.5,27.0,"Carbs",25.0],["pyrénéfrom - P'tit Basque",413.1,22.3,0.2,35.9,"Dairy",100.0],["Pyrène - Fromage de brebis fermier",457.0,28.5,0.0,38.4,"Carbs",100.0],["Pyrenées pur brebis",410.0,22.4,1.8,34.8,"Carbs",100.0],["Pyrénées pure brebis",410.0,22.4,1.8,34.8,"Carbs",100.0],["Pyrenea - Eau de source Pyrenea",0.0,0.0,0.0,0.0,"Beverages",1500.0],["Pyrenea - Eau De Source Naturelle",0.0,0.0,0.0,0.0,"Beverages",100.0],["Pyrénéa",0.0,0.0,0.0,0.0,"Beverages",1500.0],["Pyrene - Pyrène cola",41.0,0.0,8.5,0.0,"Carbs",100.0],["Pyrène Cola",179.0,0.0,8.5,0.0,"Carbs",100.0],["Pyrène limonada",34.0,0.0,76.0,0.0,"Carbs",100.0],["Pyuapomu Sparkling Juice Apple 750ML",0.0,0.0,0.0,0.0,"Beverages",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
