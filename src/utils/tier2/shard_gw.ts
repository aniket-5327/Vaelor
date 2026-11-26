import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Gwenies - Hoops Mongo",80.0,2.0,15.0,2.0,"Carbs",35.0],["Gwoon - Pikante Chilisaus",71.0,1.3,14.5,0.2,"Carbs",25.0],["Gwaltney - Thick Sliced Chicken Bologna",232.6,9.3,9.3,16.3,"Protein",100.0],["Gwaltney Bacon",70.0,4.0,0.0,6.0,"Carbs",100.0],["Gwaltney - Thick cut slice bacon",500.0,30.0,0.0,40.0,"Carbs",10.0],["Gwaltney Great Dogs",325.6,9.3,14.0,25.6,"Carbs",100.0],["Gwaltney - Saucisses",214.3,10.7,8.9,14.3,"Carbs",56.0],["Gwaltney - great hot dogs",214.3,14.3,8.9,14.3,"Carbs",100.0],["Gwaltney GREAT DOGS - Great Dogs",285.7,10.7,5.4,17.9,"Carbs",100.0],["GWK Jugendweihe",0.0,0.0,0.0,0.0,"Carbs",100.0],["Gwastell Du Myrtille",521.0,6.9,59.0,28.0,"Carbs",100.0],["Gwitterchäs",444.0,25.7,0.1,37.9,"Carbs",100.0],["Gwozey",37.0,0.1,8.6,0.1,"Carbs",100.0]]`);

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
