import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["cj foods - Cooked white rice",138.1,2.9,33.8,0.5,"Carbs",210.0],["CJ Foods - Korean BBQ Original Sauce Bulgogi-Style Marinade",157.9,1.6,36.8,0.0,"Carbs",19.0],["CJ Foods - Korean BBQ Original Sauce",184.2,0.0,42.1,0.0,"Carbs",19.0],["CJ, CJ Foods - Korean BBQ Original Sauce",157.9,0.0,36.8,0.0,"Carbs",100.0],["Cj Cheiljedang Corp - Cj, Korean Bbq Original Sauce",157.9,0.0,36.8,0.0,"Carbs",19.0],["CJ Foods - Korean Soy bean Paste",83.3,0.0,16.7,0.0,"Carbs",6.0],["Cj - Korean bbq",184.2,0.0,42.1,0.0,"Carbs",19.0],["Cj - Mini wontons",200.0,7.1,22.9,7.9,"Carbs",140.0,10.8],["CJ Foods - Gochujang",200.0,5.0,50.0,0.0,"Carbs",20.0],["CJ Foods - Seasoning mix for beancurd",74.5,2.1,14.9,1.1,"Dairy",140.0],["CJ Foods - Gochujang hot pepper paste",243.0,5.0,45.0,2.5,"Carbs",100.0],["CJ Foods - Vařená rýže s omáčkou z černé fazole",124.0,2.6,24.0,2.0,"Carbs",100.0],["CJ - Muesli croustillant aux fruits",153.0,2.9,22.0,5.3,"Fruits",35.0],["C-Joy - Farm Raised Shrimp",80.0,18.5,0.4,0.5,"Protein",100.0]]`);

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
