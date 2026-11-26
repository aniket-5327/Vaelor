import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Gâche",353.0,7.7,49.0,14.0,"Snacks",100.0],["Gâche aux éclats de chocolat noir",528.0,8.8,64.0,25.0,"Carbs",100.0],["Gü - Cheesecake caramel beurre salé",368.0,3.4,42.1,20.5,"Dairy",100.0],["Gâche chocolat noir",365.0,8.1,52.0,17.9,"Carbs",100.0],["Gâche éclats 3 chocolats 500g",317.0,10.0,48.0,8.9,"Carbs",100.0],["Gâche maison pur beurre",416.0,8.9,60.0,15.0,"Carbs",100.0],["Gâche maison",378.0,8.5,51.0,15.0,"Carbs",100.0],["Gâche tranchée",358.0,6.7,52.0,13.3,"Carbs",100.0],["Gcoc - Hawaiian Bread",289.0,7.9,57.9,1.3,"Beverages",38.0],["Gâche tranchée tradition",383.0,8.7,52.0,15.0,"Carbs",100.0],["Gâche 750g",357.0,7.8,36.1,6.5,"Carbs",100.0],["Gü Cheesecake Spanish Lemon",364.0,3.7,35.0,24.0,"Dairy",90.0],["Gâche tranchée éclats 3 chocolats",391.0,8.1,48.0,18.0,"Carbs",100.0],["Gâche tranchée bio",374.0,7.7,51.0,15.0,"Carbs",100.0],["Gâche tranchée chocolat",350.0,8.2,51.0,12.0,"Carbs",100.0],["Gâche bio",394.0,9.1,51.3,17.3,"Carbs",100.0],["Gâche vendéenne",389.0,8.9,52.6,15.9,"Snacks",100.0],["Gâche de Noël",393.0,8.9,53.0,16.0,"Carbs",100.0],["Gâche éclats de chocolat noir",522.0,9.0,64.0,25.0,"Carbs",100.0],["Gâche pur beurre et à la crème fraîche",392.0,9.0,52.0,16.0,"Snacks",100.0],["Gâche éclat de chocolat",422.0,1.0,53.0,19.0,"Carbs",100.0],["Gâche tranchée au levain",349.0,8.6,51.0,11.0,"Snacks",100.0],["Gâche pur beurre et à la creme",391.0,8.9,52.6,15.9,"Carbs",100.0],["Gâche tranchée pur beurre Saveurs de nos régions",365.0,7.2,51.0,14.0,"Carbs",100.0],["Gâche tranchée pur beurre et à la crème fraîche",369.0,7.8,52.0,14.0,"Carbs",100.0],["Gâche en tranches épaisses",381.0,8.6,52.0,15.0,"Carbs",100.0]]`);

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
