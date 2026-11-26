import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Sfogliatine cioccolato e pera",241.0,21.6,3.8,26.3,"Carbs",100.0],["Sfoglia classica",303.0,6.7,49.9,8.0,"Carbs",100.0],["Sfoglie rustiche carapan - Sfoglie rustiche",358.0,15.0,64.0,3.2,"Carbs",100.0],["Sformato di crespelle alla zucca con &quot;Asiago DOP&quot;",182.0,5.3,12.0,12.3,"Carbs",100.0],["Sfogliatine puff patry",533.3,6.7,60.0,26.7,"Carbs",100.0],["S&F - Sour Cherry jam",360.0,0.0,86.7,0.0,"Carbs",15.0],["S&F - Black Currant Jam",333.3,0.0,86.7,0.0,"Carbs",15.0],["S&F - Foie de Morue",400.0,8.3,0.0,40.0,"Protein",60.0],["S &f - Roasted Ref Peppers",33.3,0.7,6.7,0.0,"Carbs",30.0],["S&F - AJVAR Vegetable Spread",66.7,1.0,10.0,3.3,"Beverages",30.0],["S&F Food - Acacia honey",300.0,0.0,85.0,0.0,"Snacks",20.0],["S&F - Pickled Red Tomato",30.8,0.8,5.4,0.0,"Vegetables",130.0,65.0],["S & F - Canned sardines in hot tomato sauce",100.0,13.3,0.8,5.0,"Protein",120.0],["S&F - Bristling Sardines",100.0,13.3,0.8,5.0,"Carbs",120.0],["S&F Canned Sardines in Sunflower Oil",202.4,15.5,0.0,15.5,"Protein",100.0],["S&F capers",0.0,2.0,0.0,0.0,"Carbs",100.0],["S&F - Sardines In Sunflower Oil",245.0,23.0,0.0,17.0,"Fats & Nuts",100.0],["S&F - Roasted Red Peppers",26.9,0.8,5.4,0.0,"Carbs",130.0,65.0],["S&F - Cream Crackers",454.5,13.6,68.2,15.9,"Dairy",100.0],["Sfogliatine radicchio e brie",259.0,8.5,31.0,11.0,"Carbs",100.0],["Sfogliata ai carciofi",193.8,6.6,14.0,12.0,"Carbs",100.0],["Sfoglie multigraine",431.0,13.0,61.0,13.0,"Carbs",100.0],["Sfogliatine (Sugar topped puff pastry)",533.3,6.7,53.3,33.3,"Carbs",100.0],["Sfoglia delizia",535.0,4.5,64.0,29.0,"Carbs",100.0],["SFH - Recover - Whey Protein",344.8,55.2,17.2,5.2,"Protein",29.6],["SFM Enterprises Limited - Imported Salted Fish",107.1,25.0,0.0,0.0,"Protein",56.0],["Sfoglini - Chitarra",350.9,12.3,73.7,0.9,"Carbs",57.0],["Sfoglini - Bucatini",350.9,12.3,73.7,0.9,"Carbs",57.0],["SF French Vanilla Syrup",0.0,0.0,0.0,0.0,"Carbs",100.0],["Sfoglini - Whole Grain Trumpets",226.7,8.2,57.7,1.2,"Beverages",100.0],["Sfoglia per lasagne",257.0,3.9,51.2,4.0,"Carbs",100.0],["Sfogliette ai cereali",437.0,6.0,75.0,12.0,"Carbs",100.0],["SFS - Riz Cantonais",199.0,7.0,30.0,5.3,"Carbs",100.0],["SFT 171-670.094",500.0,0.0,100.0,0.0,"Carbs",100.0],["Sfilacci di equino",168.0,30.1,0.3,5.1,"Carbs",100.0],["Sfarinati",252.0,7.9,41.0,5.6,"Carbs",100.0],["Sfecla marinată Bonus",98.0,1.4,9.4,6.1,"Carbs",100.0],["Sfizioso Bianco",412.0,23.0,1.2,35.0,"Carbs",100.0],["Sformato di patate e radicchio",159.0,4.5,13.0,10.0,"Carbs",100.0],["Sfilaccio Marinato Puledro SK",197.0,18.8,0.1,13.0,"Carbs",100.0],["Ísfugl - Kjúklingalundir",106.0,22.0,0.0,1.6,"Carbs",100.0],["Sfarinatini pane di tipo 00",202.0,6.0,43.1,0.6,"Carbs",100.0],["Sfoglie",435.0,8.3,75.0,11.0,"Carbs",100.0],["Sfilacci di cavallo",186.0,35.8,0.9,4.7,"Carbs",100.0],["SFD, ALLNUTRITION - Cookie with peanut butter raspberry jelly",416.0,4.6,65.0,20.0,"Dairy",100.0],["Sfoglie di riso e mais",366.0,6.6,81.0,1.2,"Carbs",100.0],["Sfogliatine glassate",540.0,8.5,55.0,32.0,"Carbs",100.0],["SF pommes 292 -21-01i",477.0,4.6,62.1,23.0,"Carbs",100.0]]`);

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
