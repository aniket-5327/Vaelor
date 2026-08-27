import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["Fèves et pois chiches",170.0,10.0,11.0,9.0,"Carbs",100.0],["Fèves refrites biologiques aux piments verts",104.0,5.6,16.0,2.4,"Carbs",100.0],["Fèves en gelées",350.0,0.0,87.5,0.0,"Carbs",100.0],["Fèves au lard",128.0,6.4,21.6,2.0,"Carbs",100.0],["Fèves au lard béant with pork",128.0,6.4,21.6,2.0,"Protein",100.0],["Fèves gourganes vertes",48.0,3.6,7.2,0.4,"Carbs",100.0],["Fèves Vegetariennes",136.0,5.6,25.6,2.4,"Beverages",125.0],["Fèves au lard dans une sauce à la mélasse",128.0,5.6,23.2,1.2,"Carbs",100.0],["Fèves en gelée",350.0,0.0,85.0,0.0,"Carbs",100.0],["Fèves au bacon",160.0,6.0,30.0,0.5,"Carbs",100.0],["Fèves rôtis",220.0,4.0,35.0,7.0,"Carbs",100.0],["Fèves à l'ancienne avec porc",128.0,6.4,25.6,1.2,"Carbs",100.0],["Fèves Saveur De Tomates Rôties Épicées - Clark",104.0,5.6,21.6,0.8,"Carbs",125.0],["Fèves tortue noire",124.0,8.0,22.0,0.4,"Carbs",100.0],["Fèves Moongs",350.0,24.0,61.0,1.0,"Carbs",100.0],["Fève de soya",450.0,35.0,33.3,18.3,"Carbs",100.0],["Fèves blanches Navy biologiques",342.9,22.9,61.4,1.4,"Carbs",100.0],["Fèves maison cuites au four",200.0,12.0,32.0,5.0,"Carbs",100.0],["Fève lupini",123.1,20.0,7.7,5.4,"Beverages",100.0],["Fèvres à l’érable",128.0,7.2,24.8,0.8,"Snacks",100.0],["Fèves edamame grillées, salées",421.0,37.0,30.0,15.0,"Beverages",100.0],["Fèves au naturel",72.0,5.0,13.0,0.3,"Carbs",100.0],["Fève décortiquées",307.0,25.1,33.3,2.1,"Carbs",100.0],["Fève de soya écaleés",12.0,1.2,0.9,0.5,"Carbs",100.0],["Fäv Keto Mini Cookies",500.0,13.3,30.0,46.7,"Snacks",100.0],["FÄV",500.0,13.3,30.0,46.7,"Carbs",100.0],["Fèves à la mélasse avec du porc",128.0,6.4,24.0,0.8,"Carbs",100.0],["Fèves germées Oriental",123.1,0.0,9.2,7.7,"Beverages",100.0],["Fèves germées",50.0,4.6,10.6,0.2,"Carbs",100.0],["Fêves Noires",140.0,2.0,18.0,7.0,"Carbs",100.0],["FÈVES EDAMAME, NON SALÉES, RÔTIES À SEC",400.0,35.0,32.5,15.0,"Carbs",100.0],["Féves gourganes extra larges",48.0,3.6,8.4,0.0,"Carbs",100.0],["FV Foods - Ube Keso Loaf",210.5,7.9,42.1,1.3,"Carbs",76.0],["FV Foods - Loaf Bread",239.4,8.5,47.9,2.1,"Carbs",71.0],["Fève adukis bio",330.0,20.0,0.0,1.0,"Carbs",100.0],["Fèves épicées - Al xtreme",25.0,2.5,0.0,0.0,"Carbs",100.0],["Fèves Cuites",81.0,5.0,11.0,4.0,"Carbs",100.0],["Fèves ~5kg",61.6,6.8,4.2,0.7,"Beverages",100.0],["Fèves CAT 2 BIO 5kg",61.6,6.8,4.2,0.7,"Beverages",100.0],["Fève de Tonka",42.0,0.0,3.3,0.0,"Carbs",100.0],["Fèves torréfiées Colombie",605.0,14.8,5.5,53.2,"Carbs",100.0],["Fèves cuisinées au chorizo",85.0,4.3,4.5,5.0,"Carbs",100.0],["Fèves Edamamé",95.0,7.8,2.9,4.9,"Beverages",100.0],["FÈVES",340.0,22.5,58.0,1.6,"Carbs",100.0],["Fèves édamamé",59.0,4.0,2.3,2.5,"Beverages",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
