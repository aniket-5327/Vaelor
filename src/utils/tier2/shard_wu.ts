import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["wun tun noodles",360.0,16.0,72.0,0.0,"Fast Food / Rest.",100.0],["Wug - Keep Calm - Chicle relajante",105.0,0.0,35.0,1.0,"Carbs",100.0],["Wunder Beeren",0.0,0.0,0.0,0.0,"Beverages",100.0],["Wumingxiaozu - Rice Cereal Cracker",500.0,2.0,70.0,25.0,"Snacks",20.0],["Wurzener - Haferflocken",368.0,13.0,60.0,6.5,"Beverages",100.0],["Wurzener - Grüne Erbsen",324.0,21.0,51.0,1.6,"Carbs",100.0],["Wurzener - Erdnuss Flips",484.0,12.0,50.0,25.0,"Snacks",100.0],["Wurstel Evolution",150.0,12.5,2.0,9.0,"Carbs",100.0],["Wurstel di puro suino",265.0,14.0,0.5,23.0,"Carbs",100.0],["Wuberone di pollo",214.0,14.0,0.5,17.0,"Carbs",100.0],["Wuber - Wüber gli Originali di Puro Suino",292.0,14.0,0.5,26.0,"Protein",100.0],["Wurstel di suino",329.0,17.0,0.0,29.0,"Carbs",100.0],["Wurstel 100% pollo doc",214.0,14.0,0.5,17.0,"Carbs",100.0],["Wuerstel",172.0,14.6,0.2,12.5,"Carbs",100.0],["Wurstel",172.0,14.7,0.2,12.5,"Carbs",100.0],["Wustel",177.0,14.2,0.7,13.0,"Carbs",100.0],["Wurstel al formaggio",235.0,15.0,1.1,19.0,"Carbs",100.0],["Wustel croissant",355.0,10.4,26.9,22.4,"Carbs",100.0],["wurstel di puro suino senza pelle",259.0,12.0,1.0,23.0,"Carbs",100.0],["Wutacher Apfelsaft",44.0,0.1,10.2,0.1,"Beverages",1000.0],["Wusterl",180.0,15.0,0.8,13.0,"Carbs",100.0],["Wurzelbrot hell",260.0,11.1,50.4,0.8,"Carbs",100.0],["Wurst&CO - Schinken-Zuschnitte",156.0,19.0,1.5,8.0,"Carbs",100.0],["Wudy salchichas",240.0,15.0,0.0,20.0,"Carbs",100.0],["Wurstel Naturale Frankurter",394.0,1.7,1.2,39.5,"Carbs",100.0],["Wursttheke/SCHENKE (EDEKA) - Kasseler Aufschnitt, Gyros",117.0,20.0,0.3,4.0,"Carbs",100.0],["Wurstel artigianale",280.0,12.7,3.5,23.9,"Carbs",100.0],["Wurzelspeck",513.0,17.0,0.5,49.0,"Carbs",100.0],["Wurzel Speck",513.0,17.0,0.5,49.0,"Carbs",100.0],["Wurstel senza pelle",289.0,14.0,2.0,25.0,"Carbs",100.0],["Wurstragout mit Kartoffeln",91.0,3.4,9.0,4.3,"Carbs",100.0],["Wulff Co - Frozen Tomahawk",194.0,20.3,0.0,12.1,"Carbs",100.0],["Wurstel di pollo",225.0,13.0,0.5,19.0,"Carbs",100.0],["Wurstel frannkfurter",288.0,13.0,0.6,26.0,"Carbs",100.0],["Wurstel frankfurter",288.0,13.0,0.6,26.0,"Carbs",100.0],["Wuster Meraner",287.0,15.0,0.5,25.0,"Carbs",100.0],["Wurzelbrot",225.0,8.7,43.0,2.0,"Carbs",100.0],["Wurstel Servelade",258.0,14.0,1.0,22.0,"Carbs",100.0],["Wurstjause",282.0,19.0,1.1,22.0,"Carbs",100.0],["Wurst",285.0,12.0,0.5,26.0,"Carbs",100.0],["Wulff - Fleischkäse",276.0,12.0,1.0,25.0,"Carbs",100.0],["Wurde San Pablo - Spanischer Käse aus Schaf-, Kuh- und Ziegenmilch",395.0,26.0,1.0,32.0,"Carbs",100.0],["Wurstel casalingo di suino toscano",266.0,17.0,5.0,22.0,"Carbs",100.0],["Wurst kolbasprom",511.0,18.7,1.0,48.0,"Carbs",100.0],["Wurstel di Saitan",187.0,27.0,6.1,5.5,"Carbs",100.0]]`);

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
