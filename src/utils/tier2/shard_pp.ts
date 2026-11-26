import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Pépite de chocolat - Gerblé",94.0,2.0,13.0,3.5,"Carbs",20.0],["Ppang Bujang - Salted Butter Rolls",509.1,5.5,63.6,25.5,"Dairy",55.0],["Pépites de chocolat composées",460.0,4.0,70.0,24.0,"Carbs",100.0],["Pépites de chocolat au lait",533.3,6.7,66.7,26.7,"Carbs",100.0],["Pépites de chocolat",533.3,6.7,66.7,26.7,"Carbs",100.0],["Pépites de dinde",210.0,12.0,19.0,10.0,"Carbs",100.0],["pépittes de poulet veggie",250.0,15.0,18.0,13.0,"Protein",100.0],["Ppo - Philo Dough",288.9,8.9,60.0,2.2,"Carbs",45.0],["Pépites aux Fruits",352.9,0.0,88.2,0.0,"Fruits",100.0],["ppp",542.0,5.7,60.0,34.3,"Carbs",100.0],["Pépite de fève de cacao",642.0,12.0,2.1,53.0,"Carbs",15.0],["Pépites et pétales croustillants 3 chocolats",434.0,8.2,68.0,13.0,"Carbs",100.0],["Pépites de Poulet panées",218.0,18.0,15.0,15.0,"Protein",100.0],["Pépite - Noix de cajou au miel",534.0,13.0,53.0,30.0,"Carbs",40.0],["Pépites saveur caramel",390.0,11.9,53.2,13.8,"Carbs",30.0],["Pépites croustillantes chocolat noir",389.0,11.8,52.6,14.9,"Carbs",30.0],["Pépito croc sablé",499.0,6.1,65.0,23.0,"Carbs",100.0],["Pépites",349.0,9.2,47.0,13.0,"Carbs",100.0],["Pépites d’érable",333.3,0.0,85.7,0.0,"Carbs",100.0],["pépites de poitrine de poulet",216.7,11.7,23.3,7.5,"Carbs",100.0],["Pépites de pâte à biscuits",433.3,3.3,66.7,16.7,"Snacks",100.0],["Pépite de chocolat noir",533.3,6.7,60.0,30.0,"Carbs",100.0],["Pépins almond mylk",128.0,3.9,8.0,8.9,"Fats & Nuts",100.0],["Pépites & Sentiments",534.0,8.0,30.0,39.5,"Carbs",100.0],["Pépites de chocolat non sucré",666.7,13.3,0.0,60.0,"Carbs",100.0],["Pépéronni",250.0,17.5,5.0,17.5,"Carbs",100.0],["ppura - Vegane Bolognese",76.0,1.4,10.0,2.8,"Carbs",100.0],["Pépé-fromage",330.0,15.0,28.0,18.0,"Carbs",100.0],["Pépites Squick Squick",352.9,14.1,28.2,20.0,"Carbs",100.0],["Pépites de saumon fumé à l'érable",236.4,21.8,14.5,10.9,"Carbs",100.0],["Pépite de chocolat blanc",500.0,6.8,58.9,31.2,"Carbs",100.0],["Pépites et pétales croistillants 3chocolats",434.0,8.2,68.0,13.0,"Carbs",100.0],["Pépites De Cuisse De Poulet ~ 20g S/AT - Barquette ~500gx8",213.0,28.9,2.1,9.9,"Protein",100.0],["Pépite de figues",333.0,2.1,78.0,0.7,"Carbs",100.0],["Ppura - Pesto Rosso",307.0,3.6,12.0,26.0,"Carbs",100.0],["Pépites de caramel",375.0,0.5,85.0,4.0,"Carbs",100.0],["Pépins de grenade",72.0,1.1,14.0,0.5,"Carbs",100.0],["PP à la bière Corse",405.0,24.0,1.5,34.0,"Carbs",100.0],["Pápai hús - Sütnivaló kolbász",329.0,14.0,0.8,30.0,"Carbs",50.0],["Pépites de gouda extra vieux",400.0,27.0,0.0,33.0,"Carbs",100.0],["Pépites crunchy muesli en sachet",471.0,6.0,62.0,21.0,"Carbs",100.0],["Pápai füstölt sertés karaj",109.0,22.0,0.7,2.0,"Carbs",100.0],["Pp - Peru",97.0,21.4,2.0,0.8,"Carbs",100.0],["PPC Choco clean sans arôme",184.0,4.8,17.8,10.0,"Carbs",100.0],["PPC Vanille clean",186.0,4.3,16.3,11.5,"Carbs",100.0],["Pépites de chocolat noir",512.0,6.5,54.0,28.0,"Snacks",125.0],["Pépite cassis",337.0,1.1,79.0,0.5,"Carbs",100.0],["Pépite choco-fraose",556.0,4.0,59.0,33.0,"Carbs",100.0],["Pépites de chocolat arôme naturel",515.0,7.2,54.8,27.9,"Carbs",100.0],["Pépites chocolat &quot;arôme&quot; tvn Vahiné",511.0,6.0,54.3,28.0,"Carbs",100.0]]`);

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
