import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["2 Beef Steak and Caramelised Onion Burgers",246.0,21.0,8.7,13.9,"Protein",100.0],["2 babas Savarins &quot;fait maison",223.0,3.6,28.0,5.5,"Carbs",100.0],["2 brochettes de boeuf aux poivres",98.0,14.0,1.2,4.0,"Carbs",100.0],["2 Biftecks Bio",113.0,23.0,0.0,2.3,"Carbs",100.0],["2 bifteck bio",113.0,23.0,0.0,2.3,"Carbs",100.0],["2 bretzels chocolat",363.0,6.9,37.0,20.0,"Carbs",100.0],["2 bûche mousse 3 chocolat",467.0,4.9,35.0,34.0,"Carbs",100.0],["2 bavettes d'aloyau",114.0,21.0,0.0,3.3,"Carbs",100.0],["2 bavette d’aloyau",114.0,21.0,0.0,3.3,"Carbs",100.0],["2 bio - Protéines de soja",352.0,50.0,14.0,7.5,"Carbs",22.0],["2 bagele cereales",271.5,8.0,46.0,7.2,"Carbs",100.0],["2 brioche chocolate popovers, 2 brioche",371.0,8.6,48.6,15.7,"Beverages",70.0],["2 Betties - Chocolate chunk rounds",500.0,15.0,40.0,30.0,"Snacks",20.0],["2 Boules Meringuees",455.0,1.0,48.3,27.4,"Carbs",100.0],["2 burritos a la mexicaine",249.0,11.0,29.0,9.4,"Fast Food / Rest.",100.0],["2 Beef Fillet Wellington’s with Ted Wine & Port Jus",225.0,7.5,22.3,11.6,"Protein",100.0],["2 blanc de poulet classic",111.0,24.0,0.5,1.0,"Carbs",100.0],["2 brochettes boeuf ail des ours",158.0,15.0,2.0,10.0,"Carbs",100.0],["2 boudins noirs aux pommes",262.0,10.0,6.3,21.0,"Protein",100.0],["2 Blanc de poulet assaisonnée",209.6,28.3,2.2,9.7,"Carbs",100.0],["2 boudins blancs au porto",204.0,14.0,1.0,16.0,"Protein",100.0],["2 biftecks petit appétit",113.0,23.0,0.0,2.3,"Carbs",100.0],["2 brochettes de porc tandoori",122.0,15.0,2.0,6.0,"Protein",100.0],["2 brochette bœuf marinée 3 poivres",142.0,12.0,1.5,7.0,"Carbs",100.0],["2 burgers aux légumes",114.0,11.0,9.2,2.7,"Fast Food / Rest.",100.0],["2 bavettes d' Aloyau",131.0,20.0,0.3,5.7,"Protein",100.0]]`);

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
