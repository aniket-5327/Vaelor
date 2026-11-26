import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Décors perles argent",373.0,0.7,92.0,0.0,"Carbs",100.0],["Décors a parsemer",367.0,0.6,91.0,0.0,"Carbs",100.0],["Décor perles multicolores à parsemer",368.0,0.0,92.0,0.0,"Carbs",100.0],["Décors perles sucre argenté",382.0,0.0,95.0,0.0,"Carbs",100.0],["Décadente Napolitaine",127.7,1.6,20.2,5.3,"Carbs",100.0],["Décors",375.0,0.0,100.0,0.0,"Carbs",100.0],["D'Choice - Organic Strawberry, Carrot & Quinoa",61.9,0.9,11.5,0.0,"Vegetables",100.0],["Décathlon - Whey",394.0,80.0,10.0,3.8,"Protein",30.0],["Décoration gel",247.0,0.0,62.0,0.0,"Carbs",100.0],["Découpes de poulet",112.0,20.0,0.0,1.8,"Carbs",100.0],["Découpé de poulet",112.0,24.0,0.0,1.8,"Carbs",100.0],["Découpe de poulet",105.0,23.4,0.0,1.3,"Protein",100.0],["Découpe de canard",190.5,18.5,0.1,13.0,"Carbs",100.0],["Découpe de poulet saveur barbecue",223.0,17.0,2.3,16.0,"Carbs",100.0],["Découpes de Coq Saumurée",98.7,17.0,2.3,2.3,"Carbs",100.0],["Découpe de dinde",20.0,2.0,1.0,1.0,"Carbs",100.0],["Décathlon - Lean Whey",377.0,83.0,9.0,1.1,"Protein",100.0],["Décathlon - Whey decathlon",118.0,24.0,3.0,1.1,"Protein",30.0],["Déclic melange croustillant",511.0,10.0,47.0,29.0,"Carbs",100.0],["Décathlon - Protéines en poudre",376.7,70.0,17.0,3.0,"Carbs",30.0],["Décathlon - Isolate way",118.0,24.0,3.3,1.0,"Carbs",30.0],["D - California Style Tuna Salad",170.0,7.0,4.0,14.0,"Protein",100.0],["DC Donut Bakery - Apple Fritter",350.0,5.0,41.0,19.0,"Fruits",100.0],["DC Donut Bakery - Hawaiian Ring Donut",366.7,5.6,47.8,16.7,"Fats & Nuts",90.0],["Décathlon - Protein cubes",511.0,26.0,31.0,30.0,"Protein",100.0],["Décathlon - Protein cubes décathlon",511.0,26.0,31.0,30.0,"Protein",100.0],["Décoration tube",324.0,1.0,66.5,6.0,"Carbs",100.0],["Décoration tube bleu",324.0,1.0,66.5,6.0,"Carbs",100.0],["DCR - Pâte d'arachide",577.9,22.8,18.4,47.6,"Dairy",100.0],["Décathlon - Maltodextrin goût citron vert",395.0,0.0,97.0,0.0,"Beverages",100.0],["Décathlon /Aptonia - Recovery Drink",353.1,21.9,64.1,0.9,"Beverages",64.0],["Décathlon - Protéines. Cubes",511.0,26.0,31.0,30.0,"Carbs",100.0],["Découpe de lapon à la provençale",202.0,18.0,1.1,14.0,"Carbs",100.0],["Découpe de lapin à la provençale",209.0,18.0,0.0,15.0,"Carbs",100.0],["Décorations",396.0,0.1,99.0,0.0,"Carbs",100.0],["Déciles de Kerloch - Gaufrettes au chocolat et aux noisettes",487.0,8.0,61.2,22.5,"Snacks",40.0],["Décathlon - Vegan muscle gainer",376.0,30.0,54.0,3.2,"Carbs",100.0],["Découpes d'ailes",214.0,17.0,0.5,16.0,"Carbs",100.0],["Découpes de poulet paprika",168.0,20.0,0.5,9.6,"Carbs",100.0],["Découpe de volaille",101.0,24.0,5.0,5.0,"Carbs",100.0],["Découpe de poulet fermier d'Alsace",106.0,24.7,0.5,0.8,"Carbs",100.0],["Découper poulet fermier français",112.0,25.0,0.0,1.3,"Carbs",100.0],["Découpes de poulet au paprika",252.0,18.0,1.4,20.0,"Carbs",100.0],["Découpe de poulet fermier",213.0,28.9,2.1,9.9,"Protein",100.0],["Décaféiné",1.0,0.2,0.0,0.0,"Carbs",100.0],["Découpes de dinde",139.0,20.0,0.6,6.3,"Carbs",100.0],["Découpe de poulet Sélection",109.0,24.7,0.5,0.8,"Carbs",100.0],["Décathlon - Whey gout chocolat",376.7,70.0,17.0,3.0,"Protein",30.0],["Décors à manger",416.0,1.4,91.0,5.5,"Carbs",100.0],["Décors a manger",414.0,0.0,84.0,8.7,"Carbs",100.0],["Déco pour dessert",436.0,3.1,79.0,12.0,"Carbs",100.0]]`);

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
