import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["T. Marzetti Company - New York, Texas Toast, Snack Sticks",500.0,10.0,60.0,23.3,"Beverages",30.0],["T. Marzetti Company - Black lumpfish caviar, black lumpfish",143.0,21.4,0.0,7.1,"Protein",14.0],["T. Marzetti Co. - Signature Italian Dressing",266.7,1.3,6.7,26.7,"Vegetables",30.0],["T. Marzetti Company - Gourmet Cut Italian Croutons",500.0,14.3,57.1,14.3,"Beverages",7.0],["T. Marzetti Company,Caesar Cardini´s - Croutons",500.0,14.3,57.1,14.3,"Beverages",7.0],["T. Marzetti Company - Romano gourmet cut croutons",500.0,14.3,57.1,28.6,"Beverages",7.0],["T. Marzetti Company - Cardini gourmet croutons garlic",500.0,14.3,57.1,21.4,"Beverages",7.0],["T. Marzetti Company - Chatham Village, Seasoned Herb Baked Croutons",500.0,14.3,57.1,21.4,"Beverages",7.0],["T. Marzetti Company - Chatham Village, Sprouted Ancient Grains Baked Croutons, Garlic & Butter",500.0,14.3,57.1,21.4,"Dairy",7.0],["T. Marzetti Company - Sprouted Ancient Grains Baked Croutons",500.0,14.3,57.1,21.4,"Beverages",7.0],["T - Mini Myslibarer",437.0,8.9,54.0,20.0,"Snacks",100.0],["TM Foods - Koriander",23.0,2.1,3.7,0.5,"Carbs",100.0],["Tmrw burger",238.9,18.6,11.5,13.3,"Fast Food / Rest.",100.0],["Tmrw Foods - TMRW Breakfast Patties",242.9,18.6,12.9,14.3,"Carbs",70.0],["TMRW protein shreds",209.0,16.4,10.4,11.9,"Protein",100.0],["Tâmaras secas com caroço",321.0,2.3,73.8,0.1,"Carbs",100.0],["T. Marzetti Company - Flatout, Foldit, Artisan Flatbread, Roasted Garlic",279.0,13.9,46.5,4.7,"Beverages",43.0],["T. Marzetti Company - Original gluten free flatbread, original",235.0,3.9,51.0,3.9,"Beverages",51.0],["Téma",1.0,0.1,1.5,0.0,"Beverages",100.0],["Tämptastic - Tempeh Soja",189.0,22.5,1.1,8.8,"Protein",100.0],["Tämptästic - Tempeh grüne Erbse",162.0,11.9,21.6,1.5,"Protein",100.0],["TämpTästic - Tempeh Soja & Quinoa",183.0,18.7,8.5,6.7,"Protein",100.0],["Tómate natural triturado",28.5,1.2,5.2,0.1,"Carbs",100.0],["T.M.A. - yaourt 0,1% myrtille",81.0,4.2,15.1,0.1,"Dairy",150.0],["TMF - 1121 Extra Long Basmati Rice",346.0,6.4,79.0,0.4,"Carbs",100.0],["TMP Organics - Bacon",142.2,23.9,0.3,4.9,"Carbs",100.0],["TMP ORGANICS BUTCHER - FREE RANGE BACON NITRITE FREE",142.2,23.9,0.3,4.9,"Carbs",100.0],["TM Foods - Babymais",86.0,3.0,15.8,1.2,"Carbs",100.0]]`);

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
