import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Zwagerman - Toaster pork",154.0,19.0,2.5,7.5,"Protein",15.0],["Zwagerman - Scharrel kipreepjes",105.0,17.0,3.2,2.7,"Carbs",100.0],["Zwan",196.4,14.3,1.8,17.9,"Carbs",100.0],["Zwieback &quot;Classic&quot;",424.0,12.0,74.0,8.3,"Carbs",100.0],["Zweifel - Chips paprika",469.0,6.4,60.0,21.0,"Snacks",30.0],["Zwan - Pechuga de pavo natural jamón",113.2,13.0,10.8,2.0,"Carbs",100.0],["Zweifel - Pea snack",192.5,3.0,22.5,9.4,"Snacks",80.0],["Zweifel paprika chips",515.0,5.8,53.0,30.0,"Snacks",30.0],["Zweifel - Roots",398.0,7.9,63.0,11.0,"Carbs",100.0],["Zwicks - Pretzels",440.0,12.0,72.0,10.0,"Carbs",25.0],["Zwick’s Pretzels - Chili Black Pepper Zwicksticks",422.0,10.0,70.0,10.0,"Carbs",50.0],["Zwick’s - Dill Pickle Pretzel Sticks",420.0,10.0,72.0,9.0,"Carbs",50.0],["Zweigle's - Mustard Hot Dog Relish",100.0,0.0,13.3,0.0,"Carbs",15.0],["Zweet - Passion fruit Sour Belts",368.4,2.6,89.5,1.1,"Fruits",38.0,9.5],["Zweeet Gummies - Hatching baby chicks",343.8,6.2,78.1,0.0,"Dairy",32.0,4.0],["Zweet - Gummy Beach Party Mix",333.3,6.7,76.7,0.0,"Carbs",30.0,10.0],["Zweet - Gummy Watermelon",342.9,5.7,80.0,0.0,"Beverages",35.0],["Zwiebelkuchen",205.0,5.6,22.0,10.0,"Carbs",100.0],["Zwiwback",410.0,6.2,72.0,9.4,"Carbs",100.0],["Zwagerman - Gekookte worst, gerookt Ingrediënten: 71% varkensv",288.0,12.3,2.7,25.3,"Carbs",10.0],["ZWAGERMAN VLEESWAREN - LIDL ZAVIRESWAREKIN 700 oudbaar ie. en en SLAGERS-",208.0,15.0,3.0,15.0,"Carbs",100.0],["Zwagerman - Schouderham",111.0,15.5,2.6,4.3,"Carbs",10.0],["Zwagerman, Menken - Boterhamworst",261.0,12.8,4.0,21.4,"Carbs",100.0],["Zwagerman - Carpaccio",141.0,19.0,2.9,5.7,"Carbs",61.5],["Zwagerman Vleeswaren - Streaky Bacon",596.2,35.0,0.0,35.0,"Carbs",100.0],["ZWAGERMAN - Hamblokjes, gekookt",140.0,14.5,2.5,8.0,"Carbs",150.0],["ZwagerMan - Casselerrib gerookt",125.0,17.5,2.1,5.2,"Protein",25.0],["Zwagerman - Bacon Gerookt",133.0,23.0,0.6,4.3,"Protein",15.0],["Zwagerman Vleeswaren - Leverpastij varken",308.0,12.0,1.7,28.0,"Carbs",56.0],["Zwagerman - Crème pathé cranberry",283.0,8.0,11.6,22.5,"Fruits",37.5],["Zwagerman Vleeswaren - GESNEDEN OSSENWORST WAGERMAN VAN DE MEESTERSLAGER",178.0,18.7,2.9,10.2,"Carbs",100.0],["Zwagerman (Lidl) - Achterham, gerookt",84.5,14.5,2.6,1.8,"Carbs",25.0],["Zwagerman Vleeswaren - Broodje rookworst",268.0,10.3,21.3,15.8,"Beverages",100.0],["Zwiebel Baguette",261.0,8.2,44.9,4.7,"Carbs",100.0],["Zwiebelbrot",256.0,8.3,46.0,3.4,"Carbs",100.0],["Zwiebelbrot geschnitten",247.8,8.3,46.0,3.4,"Beverages",100.0],["Zwagerman - Gebraden Rosbief",119.0,23.0,0.4,2.8,"Carbs",100.0],["Zwiebelbaguette",206.0,6.2,41.3,1.5,"Carbs",300.0],["Zwan boterhamworst",279.0,13.9,4.0,23.0,"Carbs",8.0],["Zwarte pens",249.0,11.2,9.2,18.2,"Carbs",125.0],["Zwiebelringe",503.0,4.8,54.5,29.2,"Carbs",100.0],["Zwiebel - käsewähe",258.0,10.0,18.0,16.0,"Carbs",100.0],["Zwiebelgrillies",306.0,8.6,46.5,9.0,"Carbs",100.0],["Zweibel Ringe im Backteig",216.0,3.0,25.3,11.0,"Carbs",100.0],["Zwagerman Rosbif cuit en tranches extra fines",112.0,23.0,0.6,2.0,"Protein",100.0],["Zwetchgen",294.0,3.3,34.0,16.0,"Carbs",100.0]]`);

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
