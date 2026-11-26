import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Végépaté Mediterranéen",216.7,6.7,18.3,13.3,"Carbs",100.0],["Végétales dumplinf",175.7,8.4,27.8,6.5,"Carbs",100.0],["Végétal lait de coco",62.0,0.5,6.1,4.0,"Carbs",100.0],["Végétarien union - Wrap chèvre figues",226.0,7.0,30.0,7.9,"Fast Food / Rest.",100.0],["VG Meats Four Brotheres - Mild Pork Little Vee Gees Pepperettes",240.0,40.0,0.0,6.7,"Protein",15.0],["VG - Duck Sausage",136.0,18.0,1.8,6.0,"Carbs",100.0],["Végétal ail et fines herbes à tartiner",330.8,0.5,11.0,32.0,"Carbs",100.0],["Végétal",410.0,16.0,61.0,9.9,"Carbs",100.0],["Végane de Bretagne - Beur’choco",749.0,2.8,15.7,75.3,"Carbs",100.0],["Vägga Rökeri AB - Romsås",478.0,0.7,2.0,53.0,"Carbs",25.0],["Végétez - Indian vegetable masala",87.0,2.3,12.0,2.8,"Vegetables",400.0],["Végétal - Soja cuisine semi épais",175.0,3.1,4.3,16.0,"Carbs",250.0],["VG Gourmet - Mexican 3 Bean with Fresh Jalapeño Peppers",180.0,14.0,19.0,7.0,"Fast Food / Rest.",100.0],["VG Gourmet - Sweet Potato & Black Bean Plant-based Burgers with Smoky Paprika and Fresh Herbs",180.0,8.0,21.0,6.0,"Snacks",100.0],["Végé burger « Le fabuleux »",175.0,7.5,25.0,5.0,"Fast Food / Rest.",100.0],["Végé burgers (Gourganes, jalapenos et épices boréales)",175.0,7.5,25.0,5.0,"Fast Food / Rest.",100.0],["VG Gourmet - Sweet Potato & Black Bean Plant-based burgers",190.0,9.0,28.0,6.0,"Beverages",100.0],["VG Gourmet - Mini Kebabs Plant Based",240.0,12.0,18.7,12.0,"Carbs",75.0],["VG Gourmet - Sweet Potato And Black Bean Burger",190.0,9.0,28.0,6.0,"Snacks",100.0],["Végé 2.0",304.7,60.9,10.3,2.9,"Carbs",100.0],["Végé Par Nova Pharma - Protéines Végétales Saveur Vanille",400.0,70.0,13.3,6.7,"Carbs",30.0],["Végépaté",290.0,6.5,18.5,22.5,"Carbs",100.0],["Végépaté - Très Original",225.0,9.5,27.0,10.0,"Carbs",100.0],["Végane Burger saveur bacon",321.4,19.6,23.2,16.1,"Fast Food / Rest.",100.0],["Végé Creton classique",200.0,10.0,10.0,16.7,"Carbs",100.0],["Végé Pâté",200.0,10.0,20.0,16.7,"Carbs",100.0],["Végé creton",233.3,10.0,10.0,16.7,"Carbs",100.0],["Végépâté provençal avec lin et huile d’olive",216.7,6.7,18.3,13.3,"Fats & Nuts",100.0],["Végépâté toscan avec tomates séchées",216.7,5.0,20.0,13.3,"Carbs",100.0],["Végépâté méditéranéen aux épinards",216.7,5.0,18.3,13.3,"Carbs",100.0],["Végépâté Indien aux lentilles et cari",200.0,8.3,20.0,11.7,"Carbs",100.0],["Végépâfé",200.0,6.7,15.0,11.7,"Carbs",100.0],["Végane de Bretagne - Pod'Choco",525.0,9.4,48.1,32.2,"Snacks",100.0],["Véga légumes verts tropicaux du paradis",405.4,54.1,24.3,10.8,"Beverages",37.0],["Véga - Boisson au beurre de noix",170.0,20.0,8.0,6.0,"Carbs",39.0],["Véga One, Vega - Vega One All-In-One Nutritional Shake Mocha Flavored",404.8,47.6,26.2,14.3,"Protein",42.0],["Végé Pâté BioBon",296.3,7.4,18.5,22.2,"Carbs",100.0],["Végé-pâté",240.7,7.4,14.8,16.7,"Carbs",100.0],["Végé-mix à saveur de crevettes",99.0,2.0,17.0,2.5,"Carbs",100.0],["Végé-mix saveur bacon",73.0,6.2,2.0,4.0,"Carbs",100.0],["Végane Tunah",200.0,16.4,10.9,12.7,"Protein",100.0],["Végétale Fingers",240.0,13.0,22.0,11.0,"Carbs",100.0],["Végior",828.0,0.0,0.0,92.0,"Fats & Nuts",100.0],["Vägga Rökeri - Varmrökt Lax",172.0,21.0,0.0,10.0,"Carbs",100.0],["Vägga Rökeri AB - Varmrökt Lax Dubbelfilé",172.0,21.0,0.0,10.0,"Carbs",100.0],["Vägga Rökeri AB - Varmrökt Lax Dubbelfilé I Bit",172.0,21.0,0.0,10.0,"Carbs",100.0],["Vägga Rökeri AB - Varmrökt Lax",172.0,21.0,0.0,10.0,"Carbs",100.0],["Végétaline (offre familiale)",900.0,0.0,0.0,100.0,"Fats & Nuts",100.0],["végétal riz au chocolat",125.0,1.3,17.4,5.2,"Carbs",100.0]]`);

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
