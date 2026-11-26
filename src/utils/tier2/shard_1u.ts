import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["1UP NUTRITION - Chocolate & Peanut Butter Blast",411.8,67.6,11.8,8.8,"Protein",34.0],["1UP Nutrition - Coconut Ice Cream",378.4,62.2,16.2,5.4,"Dairy",37.0],["1 Up - Strawberry Lychee Whey Protein Isolate",307.7,76.9,0.0,0.0,"Protein",26.0],["1up Nutrition - Guava Nectarine Clear Protein",296.3,74.1,0.0,0.0,"Protein",27.0],["1 Up Nutrition - Clear Protein Red Gummy Bear",266.7,66.7,0.0,0.0,"Protein",30.0],["1UP Nutrition - Bovine & Marine Collagen Coconut Ice Cream",352.9,82.4,0.0,0.0,"Dairy",17.0],["1UP NUTRITION - SUNDAE ICE CREAM CONE",421.1,65.8,21.1,7.9,"Dairy",38.0],["1Up Nutritional - Pre-Workout Miami Vice",40.0,0.0,0.0,0.0,"Fats & Nuts",12.5],["1up - Greens & Reds Superfoods Plus - 1 Up Nutrition",80.0,0.0,24.0,0.0,"Fats & Nuts",12.5],["1 Up Nutrition - Chocolate Coconut",352.9,82.4,0.0,0.0,"Snacks",17.0],["1Up Nutrition - Dark Chocolate Raspberry",333.3,75.8,3.0,0.0,"Protein",33.0],["1up Nutrition - Clear Protein Orange Mango",296.3,74.1,0.0,0.0,"Protein",27.0],["1Up Nutrition - Hydration Plus- Fresh Watermelon",0.0,0.0,0.0,0.0,"Beverages",5.5],["1up Nutrition - Collagen",352.9,82.4,0.0,0.0,"Fats & Nuts",17.0],["1UP NUTRITION - CLEAR PROTEIN CHERRY ITALIAN ICE",400.0,71.4,0.0,0.0,"Protein",28.0],["1UP NUTRITION - CLEAR PROTEIN WHEY ISOLATE STRAWBERRY ITALIAN ICE",307.7,76.9,0.0,0.0,"Protein",26.0],["1UP NUTRITION - CLEAR PROTEIN WHEY ISOLATE",285.7,74.1,0.0,0.0,"Protein",27.0],["1up Nutrition - Creatine + Hydration",0.0,0.0,0.0,0.0,"Fats & Nuts",9.5],["1UP Nutrition Creatine",0.0,0.0,0.0,0.0,"Fats & Nuts",11.5],["1UP Nutrition - Lemon Italian Ice",296.3,74.1,0.0,0.0,"Protein",27.0],["1UP Nutrition - 1up Fruit Punch",307.7,76.9,0.0,0.0,"Fruits",26.0],["1Up Nutrition - Clear Protein Whey Isolate Peach Mango",307.7,76.9,0.0,0.0,"Protein",26.0],["1UP NUTRITION - STRAWBERRY ITALIAN ICE",307.7,76.9,0.0,0.0,"Fruits",26.0],["1UP Nutrition - BCAA Glutamine & Collagen",38.5,7.7,0.0,0.0,"Fats & Nuts",13.0],["1up Nutrition - Greens & Reds Superfoods Plus",80.0,0.0,24.0,0.0,"Fats & Nuts",12.5],["1Up Nutrition - Mango Italian Ice Protein Powder",307.7,76.9,0.0,0.0,"Protein",26.0],["1up Nutrition - 1UP Clear Protein (Peach Rings) - 1UP Nutrition",296.3,74.1,0.0,0.0,"Protein",27.0],["1 Up Nutrition - Bovine & Marine Collagen + Glow Support",352.9,82.4,0.0,0.0,"Fats & Nuts",17.0],["1 Up Nutrition - Clear Protein Whey Isolate Coconut Water",346.2,76.9,3.8,1.9,"Protein",26.0],["1Up Nutrition - Creatine + Energy&Focus -Limoncello",0.0,0.0,0.0,0.0,"Fats & Nuts",9.0],["1UP Nutrition - Vanilla Ice Cream Iso Protein Premium Whey Isolate",343.8,78.1,3.1,0.0,"Protein",32.0],["1UP Nutrition - ISO PROTEIN Chocolate Milkshake",343.8,78.1,3.1,0.0,"Protein",31.0],["1 Up Nutrition - Caramel Toffee Macchiato",382.4,66.7,11.1,5.6,"Fats & Nuts",100.0],["1UP NUTRITION - WHEY PROTEIN STRAWBERRY SHORTCAKE ICE CREAM",500.0,65.8,15.8,5.3,"Protein",38.0],["1up Nutrition - Birthday Cake Whey Protein",400.0,71.4,14.3,5.7,"Protein",35.0],["1UP Nutrition - Peanut Butter Cookie",343.8,78.1,3.1,0.0,"Dairy",32.0],["1Up Nutrition - Greens & Reds (Mixed Berry)",90.9,9.1,27.3,0.0,"Fruits",11.0],["1UP Nutrition - Whey Protein Coconut Ice Cream",378.4,62.2,16.2,5.4,"Protein",37.0],["1up - Sour Bursts Fruit Chews",385.7,0.0,91.4,2.9,"Fruits",35.0,4.4],["1UP - Freeze Dried Sour Strips",392.9,3.6,85.7,3.6,"Carbs",28.0],["1UP - Rainbow Blasted Sour Belts",400.0,0.0,88.0,2.0,"Carbs",25.0],["1 Up - Blue Razz Sour Belts",400.0,0.0,88.0,2.0,"Carbs",25.0],["1UP - Sour Rush Blue Razz",357.1,0.0,85.7,0.0,"Carbs",28.0]]`);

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
