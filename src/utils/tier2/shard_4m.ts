import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["4 Muffins fourrés chocolat noisettes",464.0,5.7,52.8,25.2,"Carbs",100.0],["4 morceaux combo",135.4,8.3,12.5,6.1,"Carbs",1056.0],["4 mini Donuts nappés goût chocolat",447.0,5.4,43.0,28.0,"Snacks",100.0],["4 muffins au cacao",438.0,5.8,48.6,23.9,"Snacks",100.0],["4 muffins aux chocolats",393.0,3.5,44.0,22.0,"Carbs",100.0],["4 madeleines vanille craquante",451.0,5.3,44.0,28.0,"Carbs",100.0],["4 muffins fruits du jardin",360.0,6.0,45.0,17.0,"Snacks",100.0],["4 Muffins aux pépites de chocolat",393.0,3.5,44.0,22.0,"Carbs",100.0],["4 Muffins au chocolat",393.0,31.0,43.0,23.0,"Carbs",100.0],["4 murfins myrtille",370.0,4.2,47.2,17.9,"Carbs",100.0],["4 muffins a la myrtille",370.0,4.2,47.2,17.9,"Snacks",100.0],["4 muffins chocolat",464.0,5.7,52.8,25.2,"Carbs",100.0],["4 Mini Cake",465.0,5.3,57.0,25.0,"Carbs",100.0],["4 mini gratins dauphinois",130.0,3.5,13.0,6.7,"Carbs",100.0],["4 meringues natures",373.0,4.3,89.0,0.0,"Carbs",100.0],["4 mini gratins de Pommes de terre à la truffe blanche d'été 1%",127.0,2.8,14.4,6.2,"Carbs",100.0],["4 Médaillon de porc grill",130.0,2.0,2.4,4.7,"Carbs",100.0],["4 Madonne Caseificio Dell'Emilia - Parmigiano Reggiano",402.0,32.0,0.0,30.0,"Protein",100.0],["4 Madonne",402.0,32.0,0.0,30.0,"Carbs",100.0],["4 madonne caseificio dell’emilia",399.4,32.0,0.0,30.0,"Carbs",100.0],["4 muffins au pepites de chocolat",437.0,5.6,49.0,24.0,"Snacks",100.0],["4 Muffins cacao aux pépites de chocolat",441.0,5.8,47.0,25.0,"Snacks",100.0],["4 morteau ipg label rouge",265.0,20.4,0.3,20.5,"Beverages",100.0],["4 merguez véritables",273.0,14.0,1.9,23.0,"Carbs",100.0],["4 Muffins citron",356.0,5.7,45.0,17.0,"Carbs",100.0],["4 maxi samoussas Thaï",170.0,3.9,23.0,5.7,"Carbs",100.0]]`);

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
