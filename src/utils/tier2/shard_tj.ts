import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["TJs - Orange Glaze",266.7,0.0,66.7,0.0,"Fruits",15.0],["TJ Morris Ltd - Chopped Garlic In Marinade",100.0,4.0,13.3,2.9,"Beverages",100.0],["Tjs - Salmon",196.4,20.5,0.0,12.5,"Protein",112.0],["TJ - Brie Mushroom",428.6,14.3,0.0,42.9,"Carbs",28.0],["TJ Farms - Tater Crown Potatoes",211.8,1.2,23.5,12.9,"Vegetables",85.0],["TJ Farms - Hash Brown Potato Patties",229.5,3.3,24.6,13.1,"Vegetables",61.0],["TJ farms cut okra",35.3,1.2,7.1,0.0,"Carbs",100.0],["TJ Farms Select - Broccoli Cuts",29.4,3.5,5.9,0.0,"Beverages",85.0],["Tj Max - Raw Chia Seeds",433.3,13.3,43.3,33.3,"Fats & Nuts",30.0],["T J FENG YE TOFU CORP. - FIVE SPICE BEAN CURD",174.4,18.6,3.5,10.5,"Protein",88.0],["Tj Feng Ye Tofu Corp. - Shredded Tofu",145.0,15.0,4.0,8.0,"Protein",100.0],["TJ Feng Ye Tofu Corp - EPICE DE CAILLETTE DE HARICOTS",225.9,34.1,12.5,4.4,"Protein",85.0],["TJ Feng Ye Tofu Corp. - Fresh Beancurd Sheet",160.0,17.0,8.0,6.0,"Protein",100.0],["TJ Morris Ltd - Microwave popcorn",402.0,7.0,62.0,12.0,"Snacks",100.0],["Tjs - Bbq and black pepper Toscana chopped salad",140.0,4.0,15.0,12.0,"Vegetables",1.0],["TJM Ltd - Jelly Beans Assorted Flavours",372.0,0.0,93.0,0.0,"Snacks",100.0],["T j morris - Coconut milk",177.0,0.9,2.5,18.2,"Dairy",100.0]]`);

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
