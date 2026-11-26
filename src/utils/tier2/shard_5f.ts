import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["5 fagots de haricots verts extra fins",17.0,1.4,1.8,0.0,"Carbs",100.0],["5 fruits",56.0,0.5,11.0,0.5,"Fruits",100.0],["5 Farm Daughters - Spaghetti",317.5,14.1,70.5,1.8,"Beverages",56.7],["5 frucht cocktail classic",73.0,0.6,15.5,0.2,"Carbs",100.0],["5-Fruchr-Cocktail",71.0,0.3,16.5,0.1,"Carbs",100.0],["5-fruits cocktail",63.0,0.5,14.0,0.5,"Fruits",100.0],["5 Fruits, POM'POTES - POM'POTES SSA 5 Fruits Pomme Tropical (Pomme-Goyave-Mangue-Ananas-Passion) 36x90g Format Familial",56.0,0.5,11.0,0.5,"Beverages",100.0],["5 Fruits, POM'POTES, materne - POM'POTES Compotes Gourdes 5 Fruits Rouges 4x90g",52.0,0.5,11.0,0.5,"Beverages",90.0],["5 Fruits, POM'POTES, POM'POTES SSA, materne - POM'POTES Compotes Gourdes 5 Fruits Jaunes 4x90g",53.0,0.5,11.0,0.5,"Beverages",90.0],["5 Fruits, POM'POTES, materne - POM'POTES Compotes Gourdes 5 Fruits Exotiques 4x90g",55.0,0.5,12.0,0.5,"Beverages",90.0],["5 Fruits, POM'POTES, materne - POM'POTES Compotes Gourdes 5 Fruits Verts 4x90g",64.0,0.5,13.0,0.5,"Beverages",100.0],["5 Fruits, POM'POTES - POM'POTES Compotes Gourdes 5 Fruits Blancs 4x90g",57.0,0.5,12.0,0.5,"Beverages",100.0],["5 Fruits, POM'POTES - POM'POTES Compotes Gourdes 5 Fruits Roses 4x90g",62.0,0.5,13.0,0.5,"Beverages",100.0],["5 Fruits, POM'POTES, Sans Sucres Ajoutés 5 Fruits - pom'potes 5 fruits",55.0,0.5,12.0,0.5,"Beverages",100.0],["5 Fruits, POM'POTES - Pom Potes Materne",54.0,0.5,11.0,0.5,"Beverages",100.0],["5 Fruits, POM'POTES, Sans Sucres Ajoutés, Sans Sucres Ajoutés 5 Fruits - POM'POTES Compotes Gourdes 5 Fruits Rouges & Jaunes 36x90g Format Familial",53.0,0.5,11.0,0.5,"Beverages",100.0],["5 Fruits, POM'POTES, Sans Sucres Ajoutés - POM'POTES Compotes Gourdes 5 Fruits Verts&Exotiq 36x90g Format Familial",56.0,0.5,12.0,0.5,"Beverages",100.0],["5 Fruits, POM'POTES - Pom pot",56.0,0.5,11.0,0.5,"Beverages",100.0],["5 Fruits, POM'POTES - Pom potes",57.0,0.5,11.0,0.5,"Beverages",100.0],["5 Fruits, POM'POTES, POM'POTES SSA, Sans Sucres Ajoutés 5 Fruits - POM'POTES Compotes Gourdes 5 Fruits Rouges & Jaunes 12x90g",53.0,0.5,11.0,0.5,"Beverages",100.0],["5 Fruits, POM'POTES, materne - POM'POTES Compotes Gourdes 5 Fruits Exotiques & Verts 12x90g",56.0,0.5,12.0,0.5,"Beverages",100.0],["5 Fruits, POM'POTES - Compote Sans Sucres Ajoutés 5 Fruits Jaunes",53.0,0.5,11.0,0.5,"Beverages",100.0],["5 Fruits, Materne, POM'POTES - POM'POTES Compotes Gourdes 5 Fruits Rouges 16x90g Format Familial",52.0,0.5,11.0,0.5,"Beverages",100.0],["5 Fruits, Materne, POM'POTES - POM'POTES Compotes Gourdes 5 Fruits Exotiques 16x90g Format Familial",55.0,0.5,12.0,0.5,"Beverages",100.0]]`);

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
