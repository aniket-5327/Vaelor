import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Lpm",106.0,25.0,0.0,0.7,"Carbs",100.0],["LPG - Bierre",263.9,8.6,54.0,0.9,"Carbs",240.0,60.0],["LPG - Kartoffelsalar im Glas (vegan)",112.6,2.1,15.0,4.9,"Carbs",100.0],["L'Épicerie Neuvic - Sturgeon Steaks - Skinless and Naturally Boneless",123.0,17.7,0.0,5.8,"Protein",150.0],["L'épicurien",369.3,4.0,62.7,10.7,"Carbs",100.0],["L'épice riz pilaf",83.0,1.7,33.0,0.0,"Carbs",100.0],["L épice-riz",166.7,0.0,33.3,0.0,"Carbs",100.0],["L’épi doré",300.0,12.0,56.0,1.4,"Carbs",100.0],["L’Épi Doré - Pain « Manna Bread »",177.8,6.7,35.6,1.1,"Beverages",45.0],["L’épeautre",374.0,9.5,56.0,8.4,"Carbs",100.0],["Éléphant 200g",627.0,9.3,43.4,45.5,"Carbs",100.0],["LPG Biomarkt - LPG Scheibenkäse Hausbergkäse",428.0,27.0,0.5,35.0,"Carbs",100.0],["LPG - Allgäuer Emmentaler",370.0,28.0,0.1,29.0,"Carbs",100.0],["LPG - Bergkäse",392.0,27.0,0.0,32.0,"Carbs",100.0],["LPG - Stärnächäs Extra Alt",381.0,22.8,0.4,32.0,"Carbs",100.0],["LPG - Brie",321.0,19.0,0.5,27.0,"Carbs",100.0],["LPG - Ziegenfrischkäserolle Honig",299.0,14.7,10.8,22.1,"Carbs",100.0],["L'épicéa",121.0,22.4,1.1,2.9,"Carbs",100.0],["Lpuis",103.0,23.0,0.5,1.3,"Carbs",100.0],["L’épicier du Verger - Cacahuètes Grillées à Sec et aromatisées",612.0,25.0,14.0,49.0,"Beverages",100.0],["L'épicure les légumes secs",346.0,22.3,61.3,1.4,"Carbs",100.0],["L'épicure - Amandes crues",579.0,21.1,21.6,49.9,"Beverages",100.0],["L'épicure - distribué par SAS COEXO - Mélange Ajino Tahori - Les Fruits Secs",428.0,10.3,63.1,14.4,"Beverages",25.0],["L’ÉPICURE - Epi Forme - Mélange mendiant supérieur",508.0,10.6,42.5,31.6,"Carbs",100.0],["L'épicure - Pois chiches",351.0,20.5,47.5,5.8,"Beverages",100.0],["L. Plouvier, Lemarie Pâtissier - Baba au rhum",257.0,2.7,50.5,4.9,"Snacks",100.0],["L'épicurien - Trompette de la mort séchées",328.0,20.4,45.7,8.2,"Carbs",100.0],["L'Épi - Pain de Seigle Complet",196.0,5.6,31.1,3.2,"Beverages",100.0],["L'épi - Pain complet",220.3,6.1,34.2,4.5,"Beverages",100.0],["L'épi - Fond De Tarte L'epi,",370.0,6.8,72.0,6.0,"Beverages",100.0],["L’Épi - Gâteau carré fourré",383.0,5.2,57.6,14.5,"Beverages",100.0],["L'épi - Meringues",396.0,3.3,95.3,1.1,"Snacks",100.0],["L'Épi, Neuhauser - Stollen aux Pommes",422.0,5.2,54.0,15.0,"Beverages",100.0],["L’épi d’Or - Tarte aux fruits de montagne",354.0,5.9,60.0,9.5,"Snacks",100.0],["L'épi d'Or - Tarte du Champsaur à la framboise",326.0,6.3,45.0,13.0,"Snacks",100.0],["Lépidor tarte du champsaur",301.0,5.8,52.0,7.4,"Carbs",100.0]]`);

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
