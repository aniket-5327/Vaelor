import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Gsn Thai Green Curry",102.0,10.2,12.6,0.8,"Carbs",350.0],["GSN - Chef’s Special Roast Chicken Dinner",74.0,8.8,8.3,0.6,"Protein",350.0],["g&s wittorski - Choucroute cuite",132.0,6.1,1.0,11.0,"Carbs",100.0],["Gésier poulet",104.0,17.3,0.3,3.8,"Carbs",100.0],["Gsrlic Bread",305.6,8.3,43.1,11.1,"Carbs",100.0],["Gésiers de poulet",95.0,15.0,0.0,3.8,"Protein",100.0],["Gösser - NaturRadler alkoholfrei 0,0%",24.0,0.0,5.7,0.0,"Beverages",100.0],["Gäsene mejeri - Bondmoran",227.1,32.0,0.0,10.0,"Carbs",100.0],["G Succès Gourmand, Lidl Stiftung & Co. KG - Petit Salé aux Lentilles",108.0,9.3,9.6,3.0,"Protein",100.0],["G Succès Gourmand, Lidl Stiftung & Co. KG - Cassoulet au Confit de Canard",145.0,9.9,8.0,7.2,"Carbs",100.0],["G succes gourmand - Foie gras de canard entier",554.0,7.2,3.0,57.0,"Protein",100.0],["Gstaader Käse",391.0,28.0,0.0,31.0,"Carbs",100.0],["Gstaader",391.0,28.0,0.0,31.0,"Carbs",100.0],["Gésiers de volaille confits",171.0,24.0,0.0,8.4,"Carbs",100.0],["Gäsene - Minimunk",380.0,26.0,0.0,31.0,"Carbs",100.0],["Gäsene Mejeri - Gäsene Goda",360.0,27.0,0.0,28.0,"Carbs",8.0],["Gäsene Mejeri - Hushållsost 26%",330.0,24.0,0.0,26.0,"Carbs",100.0],["Gäsene Mejeri - Hushållsost",330.0,24.0,0.0,26.0,"Carbs",100.0],["Gäsene - Hushållsost 26%",330.0,24.0,0.0,26.0,"Carbs",100.0],["Gäsene Mejerier - Hushållsost",330.0,24.0,0.0,26.0,"Carbs",100.0],["Gästens Mejeri - Hushållsost 26%",330.0,24.0,0.0,26.0,"Carbs",100.0],["Gäsene Mejeri - Bondmoran 31%",380.0,26.0,0.0,31.0,"Carbs",100.0],["Gäsene Mejeri - Port Salut 31%",380.0,26.0,0.0,31.0,"Carbs",100.0],["Gäsene Mejeri - Port Salut Ost",380.0,26.0,0.0,31.0,"Carbs",30.0],["Gäsene Mejeri - Bondmoran 10%",220.0,32.0,0.0,10.0,"Carbs",100.0],["Gäsene - Västgötaost",380.0,26.0,0.0,31.0,"Carbs",100.0],["Gäsene Mejeri - Gäsene Special 34% Ost Lagrad 6 Månader",400.0,24.0,0.0,34.0,"Carbs",8.5],["Gäsene - Bondmoran 10%",220.0,32.0,0.0,10.0,"Carbs",100.0],["Gäsene Mejeri - Bondsmoran 10",220.0,32.0,0.0,10.0,"Carbs",100.0],["Gäsne Mejeri - Bondmorran 1å%",220.0,32.0,0.0,10.0,"Carbs",50.0],["Gäsene Mejeri - Bondmoran 10% Ost",220.0,32.0,0.0,10.0,"Carbs",100.0],["Gäsene Mejeri - Bondmoran Ost 10%",220.0,32.0,0.0,10.0,"Carbs",100.0],["Gäsene Mejeri - Sommarspecial",400.0,24.0,0.0,34.0,"Carbs",100.0],["Gäsene Mejeri - Sommarspecial Lagrad Ost 34%",400.0,24.0,0.0,34.0,"Carbs",10.0],["Gäsene - Julspecial 34%",400.0,24.0,0.0,34.0,"Carbs",100.0],["Gésiers de canard confits émincés",193.0,31.0,0.5,7.8,"Carbs",100.0],["Gs25 - Sandwich Sốt Chua Ngọt",225.0,12.0,30.8,5.9,"Fast Food / Rest.",100.0],["Gésiers de canard émincés cuits dans la graisse de canard",156.0,28.0,0.5,4.6,"Carbs",100.0],["Gésiers De Canard Confits Boîte 4 / 4",156.0,30.0,0.5,3.5,"Protein",100.0],["Gésiers cuisinés en confit",263.0,23.0,0.0,19.0,"Carbs",100.0],["Gésiers de Canards Confits",148.0,32.0,0.5,2.1,"Protein",100.0]]`);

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
