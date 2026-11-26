import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Aero",210.0,2.0,24.0,12.0,"Carbs",100.0],["Aero Truffle",555.6,5.6,55.6,36.1,"Carbs",100.0],["Aero,Nestlé - Strawberry Scoop Milk Chocolate Bar",547.6,4.8,61.9,31.0,"Dairy",42.0],["Aero hide me eggs",538.5,7.7,59.0,30.8,"Protein",100.0],["Aero peppemint",530.3,6.1,62.1,30.3,"Carbs",100.0],["Aero - Snack Size Peppermint",534.5,5.2,62.1,29.3,"Snacks",58.0],["Aero Scoops - Double Chocolate",550.0,5.0,60.0,32.5,"Snacks",40.0,5.0],["Aero - Scoops Maple",550.0,5.0,60.0,32.5,"Carbs",40.0,5.0],["AE Dairy - Sweet Cream",127.0,8.0,13.3,4.7,"Dairy",150.0],["Aeble &paerebrus",34.0,0.2,8.3,0.0,"Carbs",100.0],["Aeon - Hanjuku cheese",255.0,7.6,21.9,15.2,"Dairy",400.0],["Aerosol whipped cream",266.7,3.3,20.0,20.0,"Dairy",100.0],["Aelo - Peach Bellini",0.0,0.0,0.0,0.0,"Carbs",355.0],["Aekshea - Punjabi Pesi Gur",387.0,0.0,100.0,0.0,"Carbs",100.0],["Aesir - RAW Cfm Protein+",352.3,83.9,0.6,1.0,"Protein",100.0],["AEROFARMS - micro rainbow mix vibrant medley",19.0,1.8,3.0,0.3,"Beverages",56.7],["AEROFARMS - micro super mix hearty personal salad",29.4,2.4,4.7,0.0,"Vegetables",85.0],["AeroDesigns, AeroDesigns Inc., Aeroshot - Aeroshot Energy Green Apple",92.6,0.1,23.0,0.0,"Fruits",100.0],["Aeroshot Chocolate",356.0,10.0,53.0,8.0,"Snacks",3.0],["Aerosol de cuisson",0.0,0.0,0.0,0.0,"Carbs",100.0],["Aernoudt - Vanille Cakejes",390.0,5.0,48.0,20.0,"Carbs",95.0],["Aernoudt - Aarbei roomijs",171.0,3.0,26.0,6.0,"Dairy",150.0],["aedilla - postazien frucht mic",522.0,17.1,34.6,32.5,"Carbs",100.0],["Aerzener Brot und Kuchen, Bäckerkrönung, Penny - Roggen-Vollkornbrot",201.0,5.2,38.9,1.0,"Beverages",100.0],["Aerzener Brot und Kuchen, Bäckerkrönung, Penny - Sonnenblumenkernbrot",228.0,6.5,33.2,5.6,"Beverages",55.0],["Aelan",598.0,8.8,24.0,42.6,"Carbs",100.0],["Añejo pedro ximenez",439.0,26.0,1.5,36.5,"Carbs",100.0],["Aeropic",149.0,21.0,0.0,7.3,"Carbs",100.0],["Añejo fuerte",470.0,25.0,1.0,40.0,"Carbs",100.0],["Añejo &quot;fuerte&quot;",70.0,2.9,6.6,3.5,"Carbs",100.0],["Añejo Ibérico leche cruda",438.0,24.0,2.0,37.0,"Carbs",100.0],["Añejo tostado",509.0,29.0,1.6,43.0,"Carbs",100.0],["Añejo",466.0,24.0,2.5,39.0,"Carbs",100.0],["Añejo picante",505.0,27.0,2.4,43.0,"Carbs",100.0],["Añejo picante leche cruda",505.0,27.0,2.4,43.0,"Carbs",100.0],["Añejo seco",503.0,27.0,2.0,43.0,"Carbs",100.0],["Añejo seco leche cruda",503.0,27.0,2.0,43.0,"Carbs",100.0],["Añejo seco entrepinares",503.0,27.0,2.0,43.0,"Carbs",100.0],["Añejo fuerte leche cruda",470.0,25.0,1.0,40.0,"Carbs",100.0],["Aeon - Tan salt lemon marinade",119.0,9.4,8.2,5.7,"Carbs",100.0],["Aero,Nestle - Aero Heavenly Salted Caramel Mousse and Pecan Nuts",199.1,4.3,20.5,11.1,"Snacks",57.0],["Aero - Chocolate Caramel",142.0,5.1,20.9,3.9,"Snacks",58.0],["Aero dark&milk",148.0,5.2,21.3,4.2,"Dairy",100.0],["Aero - Building a bubblier future When you choose Aero Mo",131.0,5.2,18.1,3.9,"Carbs",100.0]]`);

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
