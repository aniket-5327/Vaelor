import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["313 - Tortilla Wrap",290.3,6.5,50.0,6.5,"Carbs",62.0,62.0],["313 Urban Tortillas - Taco & Fajita Flour Tortillas",290.3,6.5,51.6,6.5,"Fast Food / Rest.",31.0],["310 shake - All-in-one meal chocolate bliss",371.6,50.7,20.3,10.1,"Beverages",29.6],["310 Shake - All-In-One Meal",371.6,50.7,20.3,10.1,"Beverages",100.0],["310 Nutrition - All in One Meal Shake, Vanilla Creme",381.9,52.1,20.8,8.7,"Beverages",28.8],["310 all in one meal strawberry",110.0,15.0,6.0,2.5,"Fruits",27.9],["310 Nutrition - Lemon cake shake",110.0,15.0,6.0,2.5,"Beverages",8.0],["313 Urban - 10&quot; Flour Tortillas",306.5,6.5,53.2,6.5,"Carbs",62.0],["3113010162495",540.0,8.0,1.8,56.0,"Protein",100.0],["3 173990&quot;027825 Biscuits",444.0,7.7,75.2,11.7,"Snacks",200.0],["3175681302440",181.0,18.0,4.0,8.9,"Protein",100.0],["3 / 1 Bisque De Homard 2K4 Basso",63.0,1.4,7.6,3.0,"Carbs",100.0]]`);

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
