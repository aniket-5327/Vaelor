import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["BMC - beef meat balls",120.5,14.5,3.6,5.4,"Protein",83.0,16.6],["B&M - Bacon & Onion Baked Beans",138.5,6.2,26.2,1.2,"Beverages",130.0],["Bù - Merlot Rose 0%",18.6,0.2,4.3,0.0,"Carbs",188.0],["BMXX-Bodymaxx SportsNutrition - RICE CREAM Chocolate Ice Cream",350.0,8.8,78.0,2.0,"Dairy",50.0],["BMXX - Protéine Delight Fraise",359.0,77.0,5.5,5.4,"Carbs",40.0],["BMXX - Protein Delight Vanille",379.0,77.0,5.5,5.4,"Protein",40.0],["Bmxx - Whey isolate chocolat noisette",403.0,90.0,3.9,3.0,"Protein",100.0],["Bmxx - Iso Whey chocolate peanut butter",396.0,90.0,3.9,2.3,"Protein",100.0],["BMXX - Beef Clear Lime Cola",364.0,87.0,4.0,0.5,"Protein",100.0],["B'more organic, skyr yogurt, icelandic yogurt, plain",48.0,8.8,2.6,0.0,"Dairy",227.0],["B&M - Orange & Lemon Slices",363.0,0.5,88.8,0.6,"Beverages",100.0],["B&M - Movie Mix",356.0,5.2,82.0,0.6,"Snacks",100.0],["B&M - £2 -12- MEGA BONF RE LOLLIES CONTAINS REAL TREACLE",400.0,0.0,97.0,0.0,"Carbs",10.0],["B&m hot chocolate",350.0,8.0,80.0,9.0,"Snacks",100.0],["BM - Gummy Pizza",350.0,4.0,81.3,0.8,"Fast Food / Rest.",84.0],["B&M - Bunny Cookie",432.0,3.8,72.0,14.0,"Snacks",40.0],["B&M - Hot Chocolate & Mini Mallows",417.0,6.4,69.0,11.0,"Beverages",48.2],["B&M - Betsy Bunny",374.0,0.0,92.0,0.0,"Snacks",100.0],["B&M - Tomato & Garlic Stir In Pasta Sauce",39.0,1.0,7.6,0.3,"Vegetables",100.0],["B&M - Sour Frui Blast Fruit Flavour our Chewy Sweets",394.0,0.0,88.0,4.1,"Snacks",100.0],["B&M - Christmas Gummy Mix",348.0,5.9,81.0,0.0,"Carbs",100.0],["B&M Signature selection - SIGNATURE LUXURY Cashews Crunchy cashews with a sm",538.0,8.8,51.5,33.4,"Fats & Nuts",100.0],["Bmxx - Iso whey",396.0,90.0,3.9,2.3,"Protein",30.0],["B. Mixta gruesa",221.0,17.7,1.5,16.0,"Carbs",100.0],["BM - Lomo adobado de Teruel",117.0,20.4,0.8,3.6,"Carbs",100.0],["BM - Filete de contramuslo",120.0,20.0,0.0,4.5,"Carbs",100.0]]`);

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
