import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["السعر 14 ريال - سوبر سويت ( الشوكولاته الداكن)",394.0,4.1,78.8,6.4,"Carbs",100.0],["14 tartine p'tit dej nature",281.0,9.7,42.0,6.9,"Carbs",100.0],["1/4 de poitrine de porc crue salée sans od",212.0,14.2,0.3,17.1,"Protein",100.0],["大黒天物産 - 14種のスパイス鶏唐揚げ",359.0,19.0,23.0,21.2,"Carbs",100.0],["1/4 jambon désossé reconstitué",226.0,29.5,0.2,11.8,"Carbs",100.0],["1/4 JAMBON DESSOSSE RECONSTITUE",226.0,29.5,0.5,11.8,"Carbs",100.0],["141603215 - Hydro BCAA +essentials",0.0,0.0,0.0,0.0,"Carbs",100.0],["14 maxi tranches complet",242.0,8.8,42.0,2.8,"Carbs",100.0],["14 Variétés de Biscuits",549.0,7.3,52.4,32.9,"Snacks",100.0],["1/4 jambon sec desosse",198.0,26.0,0.5,6.2,"Carbs",100.0],["1/4 jambon sec desosee",159.0,26.0,0.5,6.0,"Carbs",100.0],["1/4 Jambon sec désossé",159.0,26.0,0.5,6.0,"Carbs",100.0],["1/4 Jambon de Chalosse",242.0,32.4,0.8,12.1,"Carbs",100.0],["1/4 de jambon cuit superieur fumé",148.0,24.0,0.4,5.5,"Carbs",100.0],["1/4 jambon cuit supérieur fumé dans le haut-doubs",140.0,24.0,0.4,5.5,"Carbs",100.0],["1/4 de poitrine fumée",248.0,16.0,1.0,20.0,"Carbs",100.0],["1/4 de jambon sec",169.0,31.2,0.4,4.9,"Carbs",100.0],["1/4 jambon sec",169.0,31.2,0.4,4.9,"Carbs",100.0],["1/4 jambon",169.0,31.2,5.2,4.9,"Carbs",100.0],["1/4 de jarret",248.0,26.0,0.3,16.0,"Carbs",100.0],["1/4 jambon sec desosse 9mois",222.0,28.4,0.5,12.0,"Carbs",100.0],["1/4 dejambon sec sup des Pyrénées",290.0,33.0,0.5,18.0,"Carbs",100.0],["1/4 jambon 9 mois",403.0,28.7,0.0,31.1,"Carbs",100.0],["1/4 de jambon sec 6 mois",210.0,27.9,1.0,10.6,"Carbs",100.0],["1/4 poitrine salee",236.0,15.0,1.3,19.0,"Carbs",100.0],["1/4 poitrine fumée",248.0,16.0,1.0,20.0,"Carbs",100.0],["1/4 jambon sec supérieur",222.0,28.0,0.5,12.0,"Carbs",100.0],["1/4 de cochinillo envase horneable",128.0,16.9,0.0,6.7,"Carbs",100.0],["1/4 tete de porccuite",281.0,14.4,0.0,26.0,"Carbs",100.0],["1/4 jambon de Bayonne",222.0,28.4,0.5,12.0,"Carbs",100.0],["1/4 Poitrine plate sèche",308.0,28.6,0.5,21.4,"Carbs",100.0],["1/4 jambon sec superieur de l'adour fe",222.0,28.4,0.5,12.0,"Carbs",100.0],["1/4 Jambon sec de Savoie fumé",214.0,30.0,1.0,10.0,"Carbs",100.0],["1/4 jambon de Savoie sans os sel sec (9 mois)",229.0,28.0,0.1,13.0,"Carbs",100.0],["14maxi tranches nature sans sucre ajouté",98.0,3.3,18.0,1.1,"Carbs",100.0],["14 super tartines p'tit dej",274.0,10.0,40.0,6.5,"Carbs",100.0],["1/4 de jambon sec supérieur",159.0,26.0,0.5,6.0,"Carbs",100.0],["14 maxi tranches nature",249.0,8.3,46.0,2.8,"Carbs",100.0],["140G Caramel Dur Creme Fraiche- Dupont D'isigny",414.0,1.6,82.0,8.8,"Carbs",100.0],["140G Caramel Tendre Lait Frais Dupont D'isigny",403.0,2.4,79.0,8.6,"Carbs",100.0]]`);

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
