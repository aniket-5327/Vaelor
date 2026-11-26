import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Líder - Empanadas Cóctel de Queso",401.0,10.3,32.9,25.3,"Carbs",25.0],["Líder - Empanadas de cóctel queso",401.0,10.3,32.9,25.3,"Carbs",25.0],["Líder - Tortilla Tipo Mexicana",271.4,8.0,51.4,4.3,"Carbs",35.0],["Líder - Canutos 100% sémola de trigo",322.0,12.0,66.0,1.1,"Fats & Nuts",80.0],["Líder - Champiñones",19.0,2.9,0.7,0.5,"Carbs",57.0],["Líder - Maní Tostado",587.0,24.0,13.0,50.0,"Carbs",30.0],["Líder - Aceite 100% Maravilla",827.0,0.0,0.0,92.0,"Fats & Nuts",7.0],["Líder - Bebida láctea com aveia",85.0,2.1,14.0,2.3,"Beverages",100.0],["Là deliciozza - Pizza basque",249.3,11.4,30.8,8.3,"Fast Food / Rest.",100.0],["Ldl",127.0,21.2,1.5,4.0,"Carbs",100.0],["Líder - Pão francês",299.8,8.0,58.7,1.1,"Carbs",100.0],["LDL - Saint nectaire AOP affine sur paille",332.0,21.0,1.1,27.0,"Carbs",30.0],["LDS SAS, Sans marque - Dés de jambon cuit standard",121.3,15.0,2.5,5.7,"Carbs",100.0],["LDS, Sans marque - Epaule cuite choix bloc",118.7,16.8,2.3,4.7,"Carbs",100.0],["L.D.C - Aiguillettes de poulet",102.0,24.7,0.0,0.3,"Protein",100.0]]`);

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
