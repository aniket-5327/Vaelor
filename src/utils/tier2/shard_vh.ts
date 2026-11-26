import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["VH Sauces - Lemon And Herb Peri Peri",72.0,0.2,12.8,2.0,"Carbs",125.0],["VH - Ail forte",223.5,1.2,54.1,0.0,"Beverages",100.0],["VH - Ail medium",200.0,0.3,50.0,0.0,"Beverages",30.0],["VH Teriyaki Marinade",283.3,0.3,70.0,0.0,"Carbs",60.0],["VH - Pineapple Marinade",150.0,0.2,33.3,2.5,"Fruits",100.0],["VH - Mango Curry Simmering Sauce",176.0,3.2,26.4,6.4,"Fruits",125.0],["VHH - Butter Chicken Sauce",170.0,3.0,21.0,8.0,"Protein",100.0],["VH - Pineapple Jerk Sauce",120.0,0.8,24.0,2.8,"Fruits",125.0],["VH - SOYA SAUCE",66.7,6.7,6.7,0.0,"Carbs",100.0],["VH - Lite Soya Sauce",100.0,2.7,26.7,0.0,"Carbs",15.0],["VH - Sauce Soya (régulière)",10.0,1.0,1.0,0.0,"Carbs",100.0],["VH - Teriyaki Stir Fry Sauce",100.0,0.0,24.0,0.0,"Carbs",100.0],["VH - Sauce Sichuanaise",75.0,0.5,18.3,0.0,"Carbs",60.0],["VH - Orange Ginger Stir-Fry Sauce",190.0,1.0,44.0,1.0,"Fruits",100.0],["Vh - General tao",133.3,0.7,23.3,4.2,"Carbs",60.0],["VH - Spicy Thai Chili",166.7,0.0,40.0,0.0,"Carbs",100.0],["VH - Sweet Thai Chili Sauce",200.0,0.0,53.3,0.0,"Snacks",100.0],["VH - Pad Thai Sauce",116.7,1.7,26.7,0.0,"Carbs",60.0],["VH - Arôme de cerises",133.3,0.3,33.3,0.0,"Carbs",30.0],["VH - Sweet&Sour",150.0,0.3,36.7,0.0,"Snacks",30.0],["VH - Plum Sauce",116.7,0.3,30.0,0.0,"Carbs",30.0],["VH - Haricot germés",16.0,1.6,1.6,0.1,"Carbs",125.0],["VH - Korean BBQ Barbecue",160.0,2.0,21.0,7.0,"Carbs",100.0],["VH Sauces - Medium Garlic",200.0,0.3,50.0,0.0,"Carbs",30.0],["Váhala - Valašský pršut",343.0,15.6,1.0,31.1,"Carbs",80.0],["Vó Helena - Pão Caseiro Integral",230.0,9.0,47.5,1.8,"Carbs",40.0]]`);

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
