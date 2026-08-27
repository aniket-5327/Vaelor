import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["Aktiv Flakes",394.0,7.3,75.0,6.0,"Carbs",100.0],["Ak-Mak, Ak-Mak Bakeries - Sesame Cracker",388.0,17.6,67.0,7.1,"Snacks",35.0],["Akaushi - Carne De Res Wagyu Para Hamburguesa",383.0,26.0,0.0,31.0,"Carbs",100.0],["Ak Berlin,Ehrenmal Mit Passanten 1941",575.0,8.5,33.0,43.0,"Carbs",100.0],["A Kilo Of Spices - Red Peanuts, Unsalted, Unroasted",587.0,25.7,15.5,45.5,"Fats & Nuts",100.0],["Aki’s Fine Foods - Garlic Paste",200.0,4.0,40.0,0.0,"Carbs",5.0],["Aki's Fine Foods - Mint Chutney",100.0,4.0,20.0,0.0,"Carbs",5.0],["Akro",108.8,0.2,44.0,0.0,"Carbs",100.0],["AKRO Tranche De Pêche",342.1,7.9,86.8,0.0,"Carbs",100.0],["akro - Mélange de bonbon fou",363.6,3.0,81.8,3.0,"Snacks",33.0],["Akai - Fistik's Pistachio Flavors",440.0,0.0,18.3,20.7,"Snacks",30.0],["Akawie",300.0,16.7,6.7,23.3,"Carbs",100.0],["AKI Sushi - Vinaigre pour riz à sushi",83.3,0.0,20.0,0.0,"Carbs",100.0],["Akl sushi",133.3,6.7,33.3,0.0,"Carbs",100.0],["Aki Sushi - Graines de sésame",592.6,14.8,22.2,48.1,"Carbs",27.0],["AKI SUSHI - Sauce asiatique",600.0,3.3,10.0,60.0,"Vegetables",100.0],["Aki Sushi - Aki poke duo 2 saumons",118.5,3.6,4.7,1.2,"Carbs",422.0],["Aki & Sushi,Sushi Night - Sahismi cut salmon for Poke & Sashimi",80.0,20.0,0.0,13.0,"Protein",100.0],["Aki Sushi - Win ton frit",480.0,12.0,68.0,18.0,"Carbs",25.0],["Aki Sushi - Salmon In Cubes",206.7,20.7,0.0,13.3,"Protein",150.0],["AKUOFO BAR",274.0,4.6,0.0,16.0,"Carbs",100.0],["Akuafo bar lemon flavored milk chocolate",548.0,9.2,55.2,32.2,"Dairy",100.0],["AKA MISO",100.0,0.0,0.0,0.0,"Carbs",100.0],["Akua - Kelp Burger - Lemon And Herb",317.6,14.1,28.2,17.6,"Fast Food / Rest.",85.0],["Akai Bohsho - Assorted Cookies",533.3,6.7,60.0,30.0,"Snacks",30.0],["Akesson Estate - Single-Origin Chocolate",178.6,3.6,21.4,12.5,"Snacks",100.0],["Akadia - Feta",294.0,18.0,0.2,24.0,"Carbs",50.0],["Aktów,Lidl - 10 świeżych jaj z chowu na wolnym wybiegu",140.0,12.7,0.3,9.8,"Protein",100.0],["A. Kuster Sirocco AG, Schmerikon - Sirocco Gemüsebrühe",5.0,0.3,0.2,0.3,"Beverages",100.0],["Akeo, Alimentation intelligente - Volaille à l'indienne curry et lait de coco avec édulcorant",108.0,7.4,15.4,1.8,"Carbs",100.0],["Aktifit Probiothique mangue",30.0,2.6,49.0,0.9,"Carbs",100.0],["Akawi",321.0,21.7,2.4,24.4,"Carbs",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
