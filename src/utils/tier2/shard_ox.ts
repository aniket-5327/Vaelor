import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Ox Head Brand - Rice Paper",360.0,0.0,84.0,0.0,"Carbs",25.0],["Ox Head - Rice Paper Roll",360.0,0.0,84.0,0.0,"Carbs",25.0],["Ox Head - Rice Noodles",376.5,7.1,83.5,1.2,"Fast Food / Rest.",85.0],["Ox head brand - White fragrant scented rice",340.0,8.0,78.0,0.6,"Beverages",50.0],["Ox Head - Red Cargo Rice",377.8,8.9,77.8,3.3,"Carbs",45.0],["Oxford wild blueberries",50.0,0.6,12.5,0.1,"Beverages",100.0],["小田急OX - ハーブ三元豚 ロース切身 味付け",269.0,17.3,6.2,19.2,"Carbs",100.0],["Oxfam - COCOA NUT Spread",533.0,8.8,58.0,32.0,"Snacks",100.0],["OXYDRINE",0.0,0.0,0.0,0.0,"Carbs",100.0],["Oxtail meat seasoning",286.8,0.0,61.5,6.3,"Carbs",100.0],["Oxyshred Energy Bahama Breeze",2.6,0.0,0.3,0.0,"Carbs",500.0],["OxyShred - ULTRA ENERGY",0.0,0.0,0.0,0.0,"Carbs",354.9],["Oxyshread ultra concerned",88.4,0.0,18.5,1.7,"Carbs",100.0],["Oxyshred",162.0,0.0,34.0,1.5,"Carbs",100.0],["Oxy Greens",322.6,7.5,58.1,1.1,"Carbs",9.3],["Oxyshred - Raspberry Refresh",89.3,0.0,17.9,0.0,"Fruits",5.6],["OXYGREENS - Daily Supergreens",287.4,11.5,57.5,0.0,"Carbs",8.7],["Oxyshred Ultra Concentration Ecto Freeze",34.9,0.0,3.5,0.0,"Carbs",5.7],["Oxyshred - Ultra Energy - Pina Colada",4.2,0.0,0.6,0.0,"Carbs",355.0],["OXYSHRED Infinity - PEACH Mango",1.4,0.0,0.3,0.0,"Beverages",355.0],["OXYSHRED - LEAN BAR COOKIES & CREAM",458.9,36.0,24.0,12.6,"Protein",50.0],["Oxyshred Energy Voodoo Blackberry",5.9,0.3,0.6,0.3,"Fruits",355.0],["Oxyshred - Pink Lemonade",81.1,0.0,14.3,1.8,"Carbs",5.6],["Ox & palm, corned beef with juices",268.0,19.6,0.0,19.6,"Protein",56.0],["OX & PALM - CHUNKY CORNED BEEF",267.9,19.6,0.0,19.6,"Protein",56.0],["Ox & Palm - Corned Beef",267.9,19.6,0.0,19.6,"Protein",56.0],["Oxyshred kiwi strawberry",96.2,0.0,19.2,0.0,"Fruits",100.0],["Oxyshred mango",108.7,0.0,23.9,0.0,"Fruits",100.0],["Oxyshred Gummy Snake",104.7,0.0,22.0,2.3,"Carbs",100.0],["Oxy-vita",250.0,0.0,70.0,0.0,"Carbs",100.0],["Oxyshred thermogenic fat burner",113.6,0.0,22.7,0.0,"Carbs",100.0],["Oxfam fair trade - Speculos Maya fair trade",473.0,6.3,69.8,17.9,"Snacks",100.0],["Oxy Cream 30 Volumes Oyster 1000ML",414.0,3.6,44.0,27.7,"Dairy",100.0],["Oxford lunch cake",393.0,3.9,59.5,15.0,"Carbs",100.0],["Oxygen Gym - Greek Orzo Bowl",133.3,15.0,11.9,2.9,"Carbs",420.0]]`);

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
