import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["4 Glazed Ring Doughnuts",369.0,5.5,42.8,19.3,"Fats & Nuts",100.0],["4Gold Recovery Coffee",334.2,22.0,73.7,0.6,"Beverages",100.0],["4 gaufres",379.8,8.2,25.0,27.0,"Carbs",100.0],["4 Gauffre",382.0,8.2,25.0,27.0,"Carbs",100.0],["4 gauffres",382.0,8.2,25.0,27.0,"Carbs",100.0],["4 Gaufres de liege",425.0,7.0,49.0,22.0,"Snacks",100.0],["4 graines grillees",625.0,23.0,14.0,51.0,"Carbs",100.0],["4GVN - Possible Pink Strawberry Slush Flavored Energy Drink",2.8,0.0,0.3,0.0,"Beverages",354.9],["4 gratins dauphinois",200.0,4.2,10.0,16.7,"Dairy",100.0],["4 Gorgon Mascarp Ambrosi 4.8KG",375.0,18.0,0.0,35.0,"Dairy",100.0],["4 garlic&herbs chicken kievs",282.0,11.2,16.3,18.6,"Protein",100.0],["4 galettes de blé noir",176.0,6.0,32.0,1.9,"Carbs",100.0],["4 galettes de ble noir",169.0,5.8,31.0,1.6,"Carbs",100.0],["4 généreuses coquilles Saint Jacques",110.0,13.0,5.4,4.1,"Carbs",100.0]]`);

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
