import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["M n M Beef Jerky Au Boeuf",375.0,62.5,12.5,12.5,"Protein",100.0],["Món plat - Brou casolà",42.0,2.0,0.1,3.7,"Carbs",100.0],["Mni cocake can llection",447.0,3.5,55.3,23.5,"Carbs",100.0],["Mn.Muffin au Chocolat",456.0,4.4,52.0,25.0,"Carbs",100.0],["Mnm s biscuits",101.0,1.2,13.0,5.1,"Snacks",19.8],["Münsterland - Rapsöl, nativ kaltgepresst",819.0,0.0,0.0,91.0,"Fats & Nuts",100.0],["Mnms",524.0,9.8,59.0,26.0,"Carbs",45.0],["Mándales Growers - Frozen Blueberries",51.0,0.5,12.3,0.6,"Carbs",155.0],["MN Dairy Lab - Malted Heath Bar Ice Cream",261.4,4.6,22.9,17.6,"Dairy",153.0],["Mnstry - Recovery shake",398.0,48.1,41.4,3.1,"Beverages",40.0],["MNSTRY - Slow Carb Heat",369.0,0.4,87.1,0.2,"Carbs",35.0],["Mnstry - Porridge bar",369.0,9.0,62.0,8.3,"Carbs",70.0],["Mnstry - Slow Carb",372.0,0.2,91.9,0.1,"Carbs",44.0],["MNSTRY - Recovery 8 (Mango(",373.0,15.2,75.8,0.7,"Fruits",50.0],["Mnstry - Gel 40 natural apple",267.0,0.0,67.0,0.0,"Fruits",0.6],["Mnstry - Blueberry Mint Gel 40",209.1,0.3,51.9,0.0,"Fruits",1.0],["Mnstry - Power Carb Heat 1:0.8",385.0,0.1,95.3,0.1,"Fats & Nuts",84.0],["MNSTRY - Gel40 with Natural Flavor",266.0,0.0,67.0,0.0,"Beverages",60.0],["MNSTRY - Fast Carb 1:0.8",384.0,0.2,94.8,0.1,"Carbs",43.0],["Mnstry - Power Carb Grapefuit 2:1",376.0,0.3,93.3,0.1,"Fruits",100.0],["Mnstry - Jelly 40 1:0.8 Rhubarb",278.0,0.0,69.0,0.0,"Carbs",58.0],["Mnstry - Gel 40 Caffeine",266.7,0.0,66.7,0.0,"Carbs",60.0],["MNSTRY - Power Carb 1:08 Sour Cherry",386.0,0.1,95.0,0.1,"Fats & Nuts",85.0],["MNSTRY - Intensity Bar 2:1 with Dates",350.0,2.4,76.0,3.0,"Carbs",53.0],["MNSTRY - Immune Stick",375.0,1.6,92.9,0.1,"Carbs",2.0],["Mnstry - Intensity",315.4,1.5,76.9,0.4,"Carbs",52.0],["MNSTRY - Fast Carb Heat",383.0,0.0,95.0,0.0,"Carbs",43.0],["MNSTRY - Gel 40 Caffeine Matcha",267.0,0.0,67.0,0.0,"Snacks",100.0],["MNSTRY - Gel 40 Mango",267.0,0.1,66.0,0.0,"Snacks",60.0],["MNSTRY - Protein Bar8 Haselnuss",392.0,21.0,47.0,13.0,"Protein",70.0],["MNSTRY - Gel 40 Lemon",267.0,0.0,66.0,0.0,"Snacks",60.0],["MNSTRY - Gel 40 Caffeine Cherry",267.0,0.0,67.0,0.0,"Snacks",60.0],["MNSTRY - Porridge Bar Blaubeere",370.0,5.1,67.0,7.7,"Beverages",70.0],["MNSTRY - Protein Bar8",397.0,20.0,50.0,13.0,"Protein",70.0],["Mnmlst - Greek Dressing",493.3,0.0,3.3,53.3,"Carbs",30.0],["MN Dairy Lab - Salted Pistachio Ice Cream",229.7,5.4,22.3,14.2,"Dairy",148.0],["Ménage blé entier",270.0,10.0,52.0,3.5,"Carbs",100.0],["Mānuka health",348.8,0.0,93.0,0.0,"Carbs",100.0],["München Weißwurst im Kultpack",259.0,10.0,5.0,22.0,"Carbs",100.0],["Mniam mniam - Racuchy z jabłkiem smażone",200.0,4.0,28.0,8.0,"Carbs",100.0],["Münchner Kindl Stollen",401.0,5.5,46.1,20.0,"Carbs",100.0],["Münster Chäs",335.0,19.0,0.5,21.0,"Carbs",100.0],["Mns - Super seeded crackers",509.0,23.3,3.0,38.5,"Snacks",100.0],["MN Soup.creme De Champignons 76G Co",396.0,9.4,67.0,9.7,"Carbs",100.0],["M. Noreille poisson",442.0,2.9,77.0,14.0,"Carbs",100.0]]`);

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
