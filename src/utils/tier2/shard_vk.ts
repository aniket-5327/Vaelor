import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Vkusvill - Геркулес",361.4,11.9,65.4,5.8,"Carbs",60.0],["Vkusvill - Vareniki King Cherry",191.1,3.7,38.9,2.3,"Carbs",100.0],["Vkusvill - Chicken Pelmeni",247.0,20.4,22.0,8.6,"Protein",100.0],["Vkusvill - Vareniki 4 cheese",214.7,13.5,26.0,6.3,"Dairy",100.0],["VkusVill - Kefir Lactose Free 2,5%",53.7,2.8,5.0,2.5,"Carbs",300.0],["Vkusvill - Kos khalva",320.0,2.0,70.0,3.5,"Carbs",25.0],["Vkusvill - Pelmeni with Turkey",285.1,16.6,24.3,13.5,"Carbs",100.0],["Vkusvill - Schnitzel with Mashed Potatoes",154.9,6.0,12.7,8.9,"Vegetables",210.0],["Vkusvill - Rice with Chicken",196.8,9.7,19.7,8.8,"Protein",200.0],["Vkusvill - Vareniki with Cottage Cheese",198.4,8.3,28.7,5.6,"Dairy",21.7],["Vkusvill - Syphony Roll",157.7,3.7,26.5,4.1,"Carbs",180.0],["Vkusvill - Penne with Chicken",191.2,16.2,18.1,6.0,"Protein",230.0],["VkusVill - Kids Pure From Pear Peach And Mango",46.2,0.3,11.0,0.0,"Fruits",200.0],["Vkusvill - Rice roll symphony with salmon",182.0,5.3,21.4,8.3,"Protein",180.0],["Vkusvill - Armenian bird cake with banana",284.6,3.6,39.2,12.6,"Fruits",180.0],["Vkusvill - Chicken Breast in Teriyaki Sauce",198.4,22.0,5.1,10.0,"Protein",180.0],["Vkusvill - Grille Chicken",243.0,24.0,3.0,15.0,"Protein",200.0],["Vkusvill - Smoked chicken breast",177.0,23.0,0.0,9.0,"Protein",170.0],["Vkusvill - Milk chocolate",470.1,11.1,36.0,31.3,"Dairy",50.0]]`);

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
