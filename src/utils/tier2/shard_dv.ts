import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["D+ Veganfood - Peixe vegano em iscas",111.0,16.2,12.0,0.5,"Beverages",80.0],["Dêvi - Guaraná e Açaí",8.9,0.0,2.1,0.0,"Carbs",269.0],["D - Vegetable Flavour Oven-Baked Crackers",440.0,8.0,56.0,20.0,"Snacks",25.0],["Dvc Industries Inc, The Spice Lab - Pink salt",0.0,0.0,0.0,0.0,"Carbs",1.1],["D’vine Cookies - Stuffed Peanut butter Chocolate Bites",355.6,8.9,51.1,13.3,"Dairy",45.0],["D’vash - Pecan cacao date superfood bar",390.0,10.0,54.0,14.0,"Carbs",50.0],["D'Vash - Organic Date Syrup",300.0,5.0,70.0,0.0,"Snacks",20.0],["D'Vash - Date Syrup",300.0,1.8,64.7,0.2,"Snacks",20.0],["DV SAS, Despi - Quiche Lorraine",288.0,9.8,19.6,18.9,"Fast Food / Rest.",100.0],["Dvaro - Curd Cheese With Garlic",324.0,25.0,5.1,22.0,"Dairy",100.0],["Dvaro - Lietuviškas Varškės Sūris",288.0,20.0,2.4,22.0,"Carbs",100.0],["Dvaro Mėsa - Provanso Nugarinė",167.0,28.1,0.6,5.8,"Carbs",100.0]]`);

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
