import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["NHCO Nutrition - Vege protein",345.0,70.0,5.7,2.6,"Protein",100.0],["Nha Trang Deli - Viet Beef Balls",305.3,10.5,13.7,23.2,"Protein",95.0],["NH Foods - Pollo frito ultracongelado",234.0,12.0,20.0,12.0,"Protein",100.0],["Nh Foods - Chicken Wing Karaage",238.0,12.0,20.0,12.0,"Protein",100.0],["NH Foods - Japanese Style Pork Sausage With Truffle",336.0,13.0,2.4,31.0,"Protein",100.0],["NH Foods - Katsu Curry Croquette",260.0,4.1,21.0,17.0,"Carbs",100.0],["NH Foods - Tofu Katsu",264.0,8.1,17.0,18.0,"Protein",100.0],["nh - Concombre a la creme",58.0,1.0,1.5,5.0,"Carbs",100.0],["Nhoque recheado de mussarela Liv Up - Liv up",157.0,5.4,19.0,6.7,"Carbs",100.0],["NH - Belegen Gouda",378.0,24.4,0.0,31.4,"Carbs",40.0],["NH Gouda jonge/jeune 5Tr/Sn",373.0,23.7,0.0,30.5,"Carbs",100.0]]`);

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
