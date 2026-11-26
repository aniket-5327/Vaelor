import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["M&P - Tomato & Basil Pasta Sauce",93.0,1.6,5.9,6.7,"Vegetables",100.0],["Mp combat protein powder",400.0,71.4,14.3,5.7,"Protein",100.0],["Mp - Whey",378.5,78.9,8.2,3.5,"Protein",31.7],["Mp combat protéines powder",386.0,72.1,6.8,6.9,"Carbs",100.0],["MPowder - Peri-Boost",336.7,23.0,40.0,6.3,"Carbs",30.0],["MP combat crunch",350.0,33.3,41.7,13.3,"Protein",60.0],["MP COMBAT MUSCLEPHARM - Protein Powder horchata",361.1,69.4,13.9,4.2,"Protein",36.0],["MP4U - Protein Donut - Skoreo",281.8,14.5,27.3,12.7,"Protein",110.0],["MP4U - Brookie",243.3,15.0,23.3,10.0,"Carbs",120.0],["MP4U - Protein Donut - Peanut Buster Bar",254.5,13.6,22.7,14.5,"Protein",110.0],["MP4U - Stack’d Bar",260.0,8.0,22.0,16.0,"Carbs",50.0],["MP4U - Lemon Shortbread Protein Donut",230.4,12.2,20.0,11.3,"Protein",115.0],["MP4U - Caramel Pecan Cheesecake",281.8,15.5,24.5,13.6,"Dairy",110.0],["MP4U - Protein Donut - Monkey’s Lunch",252.2,13.9,24.3,12.2,"Protein",115.0],["Mp4u - Protein donut",279.0,14.0,22.0,15.0,"Protein",100.0],["M Pokora",1.0,1.0,1.0,1.0,"Carbs",100.0],["MPS Bar Double Chocolate",370.0,32.0,34.0,15.0,"Snacks",100.0],["MP Max, MyProtein - Coconpure",900.0,0.0,0.0,100.0,"Fats & Nuts",15.0],["MPH, Sans marque - 12 oeufs frais calibre gros",142.0,12.6,0.8,9.9,"Protein",100.0],["M piatto ticinese",328.0,25.0,0.7,25.0,"Carbs",100.0],["MPreis Bio vom Berg - Bierkäse 15%",213.0,37.0,0.5,8.5,"Carbs",100.0],["m.plume",373.0,0.5,92.0,0.5,"Carbs",100.0]]`);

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
