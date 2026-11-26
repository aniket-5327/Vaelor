import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["2 Tartelettes citron meringuées",430.0,5.6,45.0,25.0,"Snacks",100.0],["2 tartelettes aux pommes",210.0,1.9,34.0,7.3,"Carbs",100.0],["2 tartelettes citron meringue &quot;fait maison&quot;",390.0,5.5,58.0,15.0,"Snacks",100.0],["2 tartelettes fraises",237.0,3.2,34.0,9.4,"Snacks",100.0],["2 tartes soleil",230.0,5.9,17.1,14.9,"Carbs",100.0],["2 tournedos de dinde",207.0,21.9,0.5,13.3,"Carbs",100.0],["2 Torsades pépites chocolat",410.0,7.5,53.0,18.0,"Carbs",100.0],["2 tartelettes passion meringuees",305.0,5.1,43.1,12.0,"Carbs",100.0],["2 tournedos dans le filet",206.0,20.0,0.0,14.0,"Carbs",100.0],["2 tournedos à griller",206.0,20.0,0.0,14.0,"Carbs",100.0],["2 tartes au poireaux",252.0,6.3,22.0,15.0,"Carbs",130.0],["2 tramezzini bio seitan e funghi",255.0,10.0,23.0,13.0,"Carbs",100.0],["2 tartelettes citron meringuée",412.0,5.6,47.0,22.0,"Snacks",100.0],["2 tartes aux poireaux frais",262.0,5.7,15.0,18.0,"Fast Food / Rest.",100.0],["2 Tartes légumineuses Provençales aux légumes frais",153.0,4.7,16.0,7.5,"Carbs",100.0],["2 tranches de saumon fumé",169.0,21.8,0.0,9.1,"Protein",100.0],["2 tr saumon fumé élevé en Irlande",169.0,21.8,0.0,9.1,"Protein",100.0],["2 Tranches de gigot d'Agneau sans os à griller",128.0,20.0,0.5,5.1,"Protein",100.0],["2 tartelettes citron meringuees",357.0,0.0,53.0,14.0,"Snacks",100.0],["2 tranches de coeur",104.0,17.0,0.0,4.0,"Carbs",100.0],["2 tranches jambon de porc cuit",142.0,20.6,0.6,6.4,"Carbs",100.0],["2 tartelettes au chocolat",512.0,0.0,44.0,35.0,"Snacks",80.0],["2 Tartelettes Tatin décongelées",240.0,1.5,42.0,6.7,"Snacks",100.0],["2 Tartelettes + 2 Éclairs",243.0,4.9,30.0,11.0,"Snacks",100.0],["2 Tartelettes au citron",428.0,5.6,41.0,26.0,"Carbs",100.0],["2 Tartare aux 2 saumons fromage frais et compotée de poivrons",198.0,11.0,2.0,16.0,"Carbs",100.0],["2 tartes fines épinards, parmesan, pignons",203.0,6.2,17.0,12.0,"Carbs",100.0]]`);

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
