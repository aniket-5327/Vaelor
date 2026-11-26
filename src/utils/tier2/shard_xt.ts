import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Xtreme Wellness - Tortilla Wraps",142.9,9.5,31.0,3.6,"Carbs",42.0],["Xtreme Wellness - Keto High Fiber Carb Friendly Tortilla Wraps",125.0,7.1,32.1,0.0,"Beverages",28.0],["Xtreme Nutrition - Strawberry Whey Protein",397.0,74.6,14.8,4.2,"Protein",100.0],["Xtreme sun",239.3,11.1,19.7,12.8,"Carbs",100.0],["Xtra Soft White",239.4,8.5,46.5,2.8,"Carbs",71.0],["Xtra Soft Whole Wheat Bread",239.4,11.3,43.7,2.8,"Carbs",71.0],["Xtrembox radiatori carbo",179.0,8.0,20.0,7.2,"Carbs",100.0],["Xtend, Refreshing Apple & Vasocharge, Refreshing Lemonade",29.6,0.0,0.0,0.0,"Fruits",13.5],["XTEND - THE ORIGINAL 7g BCAA",0.0,0.0,0.0,0.0,"Carbs",13.0],["Xtend Original 7g BCSS",0.0,0.0,0.0,0.0,"Carbs",13.5],["XTEND - THE ORIGINAL 7g BCAA MUSCLE RECOVERY + ELECTROLYTES",0.0,0.0,0.0,0.0,"Carbs",100.0],["Xtra - Mozzarella",180.0,22.0,0.5,10.0,"Carbs",125.0],["Xtra - Kogt Kylling Bryst",104.0,19.0,2.4,2.0,"Carbs",100.0],["Xtra - Rostade och saltade jordnötter",596.0,28.0,13.0,46.0,"Beverages",100.0],["Xtremstar Gourmet",376.0,12.0,63.0,6.5,"Carbs",100.0],["Xtreme Nutrition - Whey Protein Vanilla",426.5,73.5,17.6,5.9,"Protein",34.0],["Xtreme hot sauce",100.0,0.0,20.0,0.0,"Carbs",100.0],["x-tra - Xtra Orange Nectar",60.0,0.0,15.0,0.0,"Beverages",250.0],["X-tra",28.0,0.0,6.8,0.0,"Beverages",250.0],["X-tra pomegranate drink",60.0,0.1,14.7,0.1,"Beverages",100.0],["X-tra - Tomato Ketchup",130.0,0.0,33.0,0.0,"Vegetables",100.0],["Xtend - Knockout Fruit punch",0.0,0.0,0.0,0.0,"Fruits",13.3],["x thermo",2.1,0.0,0.4,0.0,"Carbs",100.0],["XTEND BCAAs (Green apple flavoured)",0.0,0.0,0.0,0.0,"Fruits",100.0],["Xtend - The Original",0.0,0.0,0.0,0.0,"Carbs",14.0],["XTEND - Hydration Mix + BCAA",58.1,0.0,11.6,0.0,"Carbs",8.6],["Xtend - Electrolytes",54.3,0.0,10.9,0.0,"Carbs",9.2],["Xtend - Eaa",294.1,58.8,5.9,0.0,"Carbs",8.5],["Xtend - Elite recovery",36.0,0.0,0.0,0.0,"Carbs",13.9],["Xtrem gainer",348.5,25.8,59.1,0.9,"Carbs",100.0],["X-Tone Fitness - Protein whey powder - chocolate flavour",370.0,80.0,8.7,2.0,"Protein",30.0],["X-Tone - Protein whey",375.0,80.0,9.0,2.2,"Protein",30.0],["x-tone - Whey protein veanilla flavour",380.0,80.0,8.7,2.7,"Protein",30.0],["X-Tone - Protein Bar",315.6,33.3,33.3,7.8,"Protein",45.0],["X-Ton - Cookies And Cream Protein Bar",315.6,33.3,35.6,8.0,"Protein",45.0],["X-tone - Clear Whey Apple",366.7,80.0,11.7,0.3,"Protein",30.0],["X-Tone - Pineapple Clear Whey",377.0,81.4,12.5,0.2,"Protein",30.0],["Xtreame",50.0,5.0,15.0,1.5,"Carbs",45.0],["Xtra - Kassler",130.0,17.0,3.7,5.0,"Carbs",100.0],["Xtra - Kassler I Bit",130.0,17.0,3.7,5.0,"Carbs",100.0],["Xtra - Pinnekjøtt Urøkt",383.0,25.0,0.0,31.0,"Carbs",100.0],["Xtra - Entrecôte Bit",200.0,21.0,0.0,13.0,"Carbs",100.0],["Xtra - Flatbiff Av Storfe",105.0,23.0,0.0,1.7,"Carbs",100.0],["Xtra - Ytrefilet Storfe",109.0,22.0,0.0,2.3,"Carbs",100.0],["Xtra - Nakkekoteletter",225.0,18.0,0.0,17.0,"Carbs",250.0],["Xtra COOP - Pinnekjøtt",383.0,25.0,0.0,31.0,"Carbs",100.0],["Xtra - Porsaan Pihvifilee Kermamarinoitu",138.0,15.0,2.0,7.7,"Carbs",100.0],["Xtra - Porsaan Pihvifilee Filébiff Av Gris",138.0,15.0,2.0,7.7,"Carbs",100.0],["Xtrembox Carbonara",179.0,8.0,20.0,7.2,"Carbs",100.0],["X-tra waves nature",522.0,6.5,54.0,30.0,"Beverages",100.0]]`);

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
