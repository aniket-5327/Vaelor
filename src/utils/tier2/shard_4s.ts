import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["4 Saucisses de Francfort",271.0,13.7,1.2,23.4,"Carbs",100.0],["4 seeded sourdough rolls",252.0,10.7,36.8,5.1,"Fats & Nuts",100.0],["4 suisses au pépites de chocolat",319.0,5.1,40.0,15.0,"Carbs",100.0],["4 sablés aux fruits frais",270.0,3.1,30.0,15.0,"Fruits",100.0],["4 suisses pépites de chocolat",365.0,5.8,46.0,17.0,"Carbs",100.0],["4 suisses au chocolat",300.0,6.2,49.0,8.4,"Carbs",100.0],["4 saucisses de Toulouse supérieur",183.0,17.0,0.5,9.4,"Carbs",100.0],["4 Saucisses de Toulouse",183.0,17.0,0.5,9.4,"Carbs",100.0],["4 Saucisses de Toulouse superieures",197.0,17.0,0.7,14.0,"Carbs",100.0],["4 saucisses de strasbourg",323.0,11.7,0.9,30.3,"Carbs",100.0],["4 saucisses de Strasbourg qualité superieure",297.0,12.3,1.0,27.1,"Carbs",100.0],["4 Saucisse de Strasbourg qualité supérieure",295.0,12.3,1.0,27.0,"Carbs",100.0],["4 saucisses de Strasbourg Qualité supérieure",299.0,13.0,0.7,27.0,"Carbs",100.0],["4 saucisses de Francfort qualite superieure",303.0,12.0,1.6,27.6,"Carbs",100.0],["4 sausisses de francfort",303.0,12.0,1.6,27.6,"Carbs",100.0],["4 saucisses de Strasbourg fumées au bois de hêtre",290.0,15.0,1.0,25.0,"Carbs",100.0],["4 saucisses au canrd 30% confites",336.0,23.0,1.0,27.0,"Carbs",100.0],["4 saucisses au canard",392.0,1.4,0.7,33.7,"Carbs",100.0],["4 Sticky Toffee Cookies",451.0,3.8,66.3,18.5,"Snacks",100.0],["4slim - Protein",403.0,77.5,10.1,5.3,"Protein",25.0],["4 saucisses de toulouse entièrement cuites",220.0,16.0,6.0,16.0,"Carbs",100.0],["4 Sisters - Jasmine Rice",355.6,6.7,80.0,0.0,"Carbs",45.0],["4 Sisters - Japonica Sushi Rice",388.9,5.6,90.7,0.9,"Carbs",54.0],["4Sisters - Authentic arborio white rice",355.6,6.7,80.0,0.0,"Carbs",45.0],["4Sisters - Butter Belle",135.7,2.9,26.4,2.1,"Dairy",140.0],["4Sisters - Extra Long Grain Organic Brown Rice",355.6,8.4,43.4,5.4,"Carbs",45.0],["4Sisters - Extra Long Grain Organic White Rice",355.6,8.9,77.8,0.0,"Carbs",45.0],["4 Saucisses au canard 30%confites",336.0,23.0,1.0,27.0,"Carbs",100.0],["4 salti in padella, Findus - Pappardelle al ragù di cinghiale",166.0,6.0,24.0,4.5,"Carbs",275.0],["4's Wholemeal Rolls",244.0,8.8,48.4,3.1,"Beverages",100.0],["4 steack haché",204.0,19.0,0.5,14.0,"Protein",100.0],["4 Saucisse Cœur Au Fromage A Raclette",240.0,16.0,19.0,19.0,"Carbs",100.0],["4 saucisses de volailles saveur chorizo",262.0,15.0,0.9,22.0,"Carbs",100.0],["4 saucisses oignon et herbes",229.0,17.0,0.0,18.5,"Carbs",100.0],["4 Saucisses fraiches",199.0,17.0,0.3,14.0,"Carbs",100.0],["4 Scottish plain scones",318.0,8.4,51.0,8.2,"Carbs",100.0],["4 Steaks hachés pur boeuf",207.0,18.0,0.0,15.0,"Beverages",100.0],["4 saucisses superieures fumees crues a cuire",246.0,20.0,1.0,18.0,"Carbs",100.0],["4 saucisses supérieures fumées crues à cuire",246.0,20.0,1.0,18.0,"Carbs",100.0],["4 Salmon Fillets",194.0,25.0,0.5,10.0,"Protein",100.0],["4 saucisses de porc",220.0,16.0,0.7,17.0,"Carbs",100.0],["4 saucisses boyau naturel",256.0,13.0,1.6,22.0,"Carbs",100.0]]`);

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
