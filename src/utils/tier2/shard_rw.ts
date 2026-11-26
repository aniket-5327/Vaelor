import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["RW Garcia - Craquelins de patate douce",500.0,6.0,60.0,28.0,"Snacks",50.0],["RW Garcia - Organic 3 Seed Sweet Beet Crackers",500.0,6.7,60.0,26.7,"Snacks",100.0],["RW Garcia - Organic Lentil With Turmeric Crackers",500.0,7.1,60.7,25.0,"Snacks",100.0],["RW garcia - Lentil with Turmeric crackers",464.3,10.7,50.0,25.0,"Snacks",100.0],["RW Garcia - Organic Sweet Potato crackers",535.7,7.1,60.7,28.6,"Snacks",28.0],["RW Garcia - organic yellow corn chips",535.7,3.6,50.0,35.7,"Snacks",28.0],["RW Garcia - 3 Seed Kale Crackers",464.3,7.1,60.7,21.4,"Snacks",100.0],["RW Garcia - SWEET POTATO crackers",500.0,6.7,63.3,26.7,"Snacks",100.0],["RW Garcia - Craquelins de betterave douce 3 graines",500.0,6.7,60.0,26.7,"Carbs",100.0],["RW Garcia - Organic 3 Seed Lentil With Turmeric Crackers",464.3,10.7,50.0,25.0,"Snacks",100.0],["R W Knudsen - Tart cherry juice",56.0,0.4,13.2,0.0,"Beverages",250.0],["R W Knudsen - Organic Beet Juice With Organic Lemon Juice",40.0,1.2,8.4,0.0,"Beverages",100.0],["R.W. Knudsen - Organic Apple Juice",45.8,0.0,11.7,0.0,"Beverages",240.0],["RW Knudsen Family - Just Tart Cherry",56.0,0.4,13.2,0.0,"Carbs",250.0],["RW Knudsen - Pineapple Tart Cherry Juice 🍒🍍",54.2,0.4,12.9,0.0,"Beverages",240.0],["RW Knudsen - Morning Blend Juice",52.0,0.4,12.0,0.2,"Beverages",250.0],["R.W. Knudsen - pomegranate juice",66.7,0.4,16.2,0.0,"Beverages",240.0],["R.W. Knudsen - Just Black Cherry Juice",80.3,0.8,18.6,0.0,"Beverages",236.6],["R.W. Knudsen - Just Cranberry Juice",29.2,0.0,7.5,0.0,"Beverages",240.0],["R.W. Knudsen - Recharge Mixed Berry",33.0,0.0,7.5,0.0,"Beverages",226.8],["R.W. Knudsen - Organic Pear Juice",62.5,0.0,15.8,0.0,"Beverages",226.8],["R.W. Knudsen - Organic tomato juice from concentrate",25.0,0.8,5.8,0.0,"Beverages",226.8],["R.W. Knudsen - Organic Very Veggie Vegetable Juice Blend Original",21.0,0.8,4.6,0.0,"Protein",226.8],["R.W. Knudsen - Organic Cranberry Pomegranate Juice",46.5,0.0,11.4,0.0,"Beverages",236.6],["R.W. Knudsen - Organic Just Prune Juice",72.0,0.4,18.8,0.0,"Beverages",100.0],["R.W. Knudsen - Organic Just Tart Cherry Juice",56.0,0.4,13.2,0.0,"Beverages",250.0],["R.W. Knudsen - Just Pomegranate Juice",64.0,0.2,16.0,0.0,"Beverages",250.0],["R.W. Knudsen - Organic Just Cranberry Juice",32.0,0.0,7.6,0.0,"Beverages",100.0],["R.W. Knudsen - Sparkling Cranberry",44.0,0.1,11.2,0.0,"Fruits",100.0],["R.W. Knudsen - Organic Apple Juice Sparkling",48.0,0.1,11.6,0.0,"Beverages",250.0],["R.W. Knudsen - Organic Beet Juice",37.5,1.2,8.3,0.0,"Beverages",240.0],["R.W. Knudsen - Organic Just Grapefruit Juice",48.0,0.8,11.2,0.0,"Beverages",250.0],["RW Knudson Family - 100% Organic Beet Juice Blend",37.5,1.2,8.3,0.0,"Beverages",240.0],["RW Knudsen - Pink Guava Dragon Fruit Juice",50.7,0.4,12.7,0.0,"Beverages",236.6],["RW Knudson - Beet Juice",38.0,1.3,8.5,0.0,"Beverages",236.6],["rw knudsen - orange mango",50.0,0.4,12.1,0.0,"Fruits",240.0],["Rüweling - Sommerwurst Mit Truthahnfleisch",309.0,20.0,1.0,25.0,"Carbs",16.0],["R Whites - Limonade",16.0,0.0,3.7,0.0,"Beverages",250.0],["R Whites - Lemonade citron",16.0,0.0,3.7,0.0,"Beverages",100.0],["R White - Whites lemonade",17.0,0.0,3.9,0.0,"Beverages",100.0]]`);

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
