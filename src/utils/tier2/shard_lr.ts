import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["LÄRABAR - ORGANIC SNACK BAR COCOA BROWNIE BLITZ",420.0,6.0,64.0,16.0,"Snacks",50.0],["LÄRABAR KIDS - Chocolate Brownie",444.4,3.7,63.0,18.5,"Beverages",27.0],["LÄRABAR - TRAIL MIX BAR DARK CHOCOLATE PEANUT BAKED NUT BAR",533.3,16.7,43.3,33.3,"Snacks",30.0],["Lârabar - Cinnamon Nut",488.9,24.4,37.8,28.9,"Fats & Nuts",45.0],["LÄRABAR - Larabar Cherry Pie",416.7,8.3,58.3,16.7,"Beverages",48.0],["Lärabar - Cashew Cookie - Larabar Cashew Cookie",479.2,8.3,56.2,25.0,"Beverages",48.0],["LÄRABAR - Chocolate Chip Cookie Dough",488.9,8.9,55.6,26.7,"Beverages",45.0],["LÄRABAR - Chocolate Brownie",511.1,8.9,57.8,20.0,"Snacks",45.0],["L'érablière En Folie - Pure Maple Syrup",210.0,0.0,53.0,0.0,"Snacks",100.0],["L'érablerie",386.0,0.0,94.7,0.0,"Snacks",100.0],["L'érable Au Fils Du Temps - Maple Butter Cones",428.6,2.4,69.0,19.0,"Dairy",42.0],["L'érablerie - Sirop d'erable biologique",260.0,0.0,67.0,0.0,"Snacks",100.0],["L’érablerie - Gelée de sirop d’érable",221.0,0.0,57.0,0.0,"Beverages",100.0],["LÄRABAR - Smother Fudger Peanut Butter Protein Bar",380.0,24.0,46.0,18.0,"Protein",50.0],["L'Érabeille - Sirop d'Érable Pur",366.7,0.0,90.0,0.0,"Snacks",60.0],["Lördagsgodis",364.0,0.0,90.0,0.0,"Snacks",100.0]]`);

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
