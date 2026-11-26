import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Néctar de Maracuya",47.0,0.0,11.8,0.0,"Carbs",100.0],["Néctar - Pera",50.0,0.0,12.5,0.0,"Beverages",100.0],["Néctar de melocotón",266.7,0.0,67.1,0.0,"Carbs",100.0],["NÚÖC MÁM THUÓNG HANG - Mixed fish sauce - sauce de poisson",10.0,2.5,0.0,0.0,"Protein",100.0],["Nchocolat noir grand cru",765.0,9.2,34.8,38.0,"Carbs",100.0],["NC - Isolate HT",374.0,89.7,2.1,0.7,"Carbs",15.0],["N!CK'S caramel ice cream bars",70.0,2.0,13.0,5.0,"Dairy",100.0],["N!CK'S - sea salt caramel",108.7,3.0,21.0,5.0,"Carbs",100.0],["N!CK'S - triple chocolate brownie flavor light ice cream",122.4,4.1,11.2,8.2,"Dairy",98.0],["N!CK'S - cookies & cream flavor light ice cream",118.3,4.3,20.4,2.7,"Dairy",93.0],["N!CK'S - peanut butter cup",132.7,5.4,25.8,9.7,"Dairy",93.0],["N!CK'S - caramel chocolate protein bar",380.0,30.0,38.0,18.0,"Protein",50.0],["N!CK'S - crispy cookie protein bar",420.0,32.0,34.0,22.0,"Protein",50.0],["NCF - Blueberry Yogurt Parfait",113.1,7.1,19.8,0.5,"Dairy",283.0],["Nüco - Certified Organic Paleo Gluten Free Vegan Coconut Wraps Wraps",500.0,7.1,42.9,35.7,"Fast Food / Rest.",14.0],["N!CK'S - Nick's Schokoladen-drink, Pulver",471.4,19.3,70.0,3.1,"Beverages",100.0],["N!ck's dark chocolate hazelnut",442.0,6.8,21.0,38.6,"Snacks",100.0],["N!ck’s dark chocolate",422.0,28.4,22.2,36.5,"Snacks",100.0],["Néctar de ponche de frutas",60.0,0.5,15.0,0.0,"Carbs",100.0],["Néctar de maracujá",97.0,22.0,20.5,0.7,"Carbs",200.0],["Néctar mango y naranja light",26.0,0.3,5.6,0.1,"Fruits",100.0],["Néctar Naranja, Mango y Zanhoria",23.0,0.3,5.4,1.0,"Fruits",100.0]]`);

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
