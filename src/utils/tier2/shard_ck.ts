import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["CK - Custard Slice",183.0,1.6,39.0,2.1,"Carbs",100.0],["CK Foodstores - Turkey Salad Bap",124.0,6.5,18.0,2.9,"Vegetables",100.0],["CK Krueger’s - Carrot Cake Cookie With Cream Cheese Icing",421.9,3.1,57.8,20.3,"Dairy",64.0],["C.Krueger's - Finest Lemon Crinkle Cookie",403.5,5.3,59.6,15.8,"Snacks",57.0],["CKN Nutrition - Vanilla Whey Advanced",400.0,67.5,15.0,8.8,"Protein",40.0],["CKN Nutrition - Cinnamon Toast MRP",340.0,42.0,42.0,5.0,"Fats & Nuts",50.0],["CK Market - Sausage breakfast burrito",520.0,23.0,53.0,24.0,"Fast Food / Rest.",232.0],["C.Kello",310.0,23.0,0.6,24.0,"Carbs",100.0]]`);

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
