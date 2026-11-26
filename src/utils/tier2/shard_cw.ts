import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["C. Warhanek - Wildlachs",112.0,21.0,0.0,3.1,"Carbs",100.0],["C&W - Frozen Brussel Sprout",54.2,3.6,9.6,0.0,"Carbs",83.0],["CWENCH - Hydration Mix, Cherry Lime",71.4,0.0,14.3,0.0,"Carbs",7.0],["Cwench Hydration Mix Berry Crush Flavour",71.4,0.0,14.3,0.0,"Fruits",7.0],["Cwench Hydration - Cherry Lime Cwench",71.4,0.0,14.3,0.0,"Carbs",7.0],["Cwench - Chocolate Whey Protein",392.9,78.6,7.1,5.4,"Protein",28.0],["Cwench - Vegan Protein Blend",382.4,67.6,17.6,7.4,"Protein",34.0],["Cwench - Celly Freeze",2.0,0.0,0.2,0.0,"Carbs",500.0],["Cwench - Frosted Vanilla Sport Bites",315.8,21.1,50.0,7.9,"Carbs",38.0],["Cwench - Sport Bites Apple Cinnamon",315.8,21.1,50.0,7.9,"Fruits",38.0],["C. Wirth & Co. - Blackened Salmon",214.3,14.3,1.5,9.7,"Protein",140.0],["Cwirty & Co. - Teriyaki Salmon Hand-Seasoned Premium Atlantic Salmon Fillets",221.4,18.6,5.7,12.9,"Protein",140.0],["C-weed Snack - Wasabi Flavour Seaweed Chips",540.0,12.0,48.0,34.0,"Snacks",50.0]]`);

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
