import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Züber Hi Protein Lokma",391.7,20.0,38.3,15.8,"Protein",12.0],["Z-Best - Whole Grain Bread",278.1,9.0,64.2,1.9,"Beverages",37.0],["Z-Best Bakery - Whole Grain Bread",325.5,12.0,58.0,3.8,"Beverages",37.0],["Z-Best - Whole Grain Sourdough Bread",270.0,8.1,56.8,0.0,"Beverages",37.0],["Zbar - Iced oatmeal cookie",150.0,2.0,24.0,5.0,"Snacks",150.0],["Z Bar Protein",130.0,5.0,23.0,2.5,"Protein",36.0],["Z Bar Protein cinnamon crunch - Cliff Kids",130.0,5.0,24.0,2.5,"Protein",36.0],["Z Bar - Cinnamon Roll",388.9,5.6,69.4,11.1,"Snacks",36.0],["Z BAR - PROTEIN SNACK BARS",371.4,13.9,63.9,6.9,"Protein",36.0],["Zbar",130.0,2.0,25.0,4.0,"Carbs",100.0],["ZBAR - Chocolate Chip Soft-Baked Energy Snack Bar",416.7,5.6,69.4,13.9,"Snacks",36.0],["Z BAR - Chocolate chip bar",140.0,2.0,24.0,5.0,"Snacks",36.0],["ZBAR - Protein Snack Bar Cookies 'N Creme",404.3,13.9,63.9,8.3,"Protein",36.0],["Zbar filled",466.7,6.7,60.0,20.0,"Carbs",100.0],["ZBar protein",130.0,5.0,23.0,3.0,"Protein",36.0],["Zbregov - Milk Drink",65.0,10.0,4.9,0.5,"Dairy",500.0],["'z bregov - Protein svjezi posni sir",74.0,12.0,3.0,1.5,"Protein",250.0],["Züber - Noutos Fırınlanmış Nohut Cipsi (Chili)",459.0,16.0,49.0,20.0,"Snacks",100.0],["Zbar iced oatmeal",150.0,2.0,24.0,5.0,"Carbs",36.0]]`);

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
