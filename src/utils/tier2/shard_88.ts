import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["8&8 - Mango Mini Loaf",350.0,5.0,41.7,20.0,"Snacks",60.0],["8&8 - Blueberry Mini Loaf",366.7,5.0,41.7,20.0,"Snacks",60.0],["8&8 - Lemon Mini Loaf",333.3,5.0,41.7,18.3,"Snacks",60.0],["8&8 - Mini Loaf Rasbery",183.3,2.5,21.7,10.0,"Carbs",120.0],["88 Panda - Shrimp Shaomai",170.0,10.0,18.0,6.0,"Protein",100.0],["88 Acres, 88Acres - Oatmeal Chocolate Chip Seed & Oat Bar",444.4,13.3,48.9,24.4,"Snacks",45.0],["88 Acres - Cookies and cream seed + oat bar",444.4,13.3,48.9,24.4,"Dairy",45.0],["88 Acres - Oatmeal Chocolate Chip Seed And Oat Bar",444.4,13.3,48.9,24.4,"Snacks",45.0],["88 acres - Chocolate chip bar",200.0,6.0,22.0,11.0,"Snacks",45.0],["88 Acres - Seed + Oat Bar",444.4,13.3,48.9,24.4,"Snacks",45.0],["88 Acres - Dark chocolate, sea salt seed and oat bar",444.4,13.3,48.9,22.2,"Snacks",45.0],["88 ACRES - BANANA BREAD",472.7,21.8,27.3,34.5,"Protein",55.0],["88Acres - Protein Chocolate Brownie Bar",490.9,21.8,38.2,29.1,"Protein",55.0]]`);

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
