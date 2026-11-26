import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Iamaní - Elixir do Amor",54.9,0.0,13.5,0.0,"Carbs",355.0],["Ian's - Italian Style Artisan-Cut Croutons",300.0,6.7,46.7,10.0,"Beverages",15.0],["Ian's, HB Specialty Foods - Original Panko breadcrumbs",344.8,6.9,72.4,0.0,"Carbs",29.0],["iamco - Spécialité végétal lait de coco et cacao",215.5,2.1,11.3,17.6,"Beverages",100.0],["I Am - Tarwi",400.0,56.2,36.9,5.0,"Carbs",16.0],["IANSA agro - POROTOS",59.0,5.0,8.8,0.4,"Carbs",195.0],["Iag Corte Buona prosciutto cotto a fette",119.0,18.0,0.5,5.0,"Carbs",100.0],["Iasi - Ciocolata Neagra Cu Cristale De Flori De Tei",527.0,7.4,34.5,38.9,"Carbs",90.0]]`);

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
