import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["NZ Protein Whey Isolate Cookies N Cream",357.9,87.4,2.9,1.0,"Protein",31.2],["NZ Protein - Orange Choc Pea Protein Isolate",422.4,74.6,8.3,12.8,"Protein",31.2],["Nz Protein - Beef Protein Double Chocolate",393.8,86.0,3.9,3.8,"Protein",31.2],["NZ protein chocolate whey isolate",377.5,73.2,6.1,6.7,"Protein",31.2],["NZ Protein - Collagen Hot Chocolate",315.5,50.5,15.5,5.5,"Protein",20.0],["NZ Protein - NZ Whey Protein Butterscotch Caramel",412.8,74.2,10.6,7.7,"Protein",31.2],["NZ Protein - R-OATS",406.7,36.8,32.7,13.2,"Protein",60.0],["NZProtein - Beef Protein Strawberry White Choc Bits",400.0,88.0,1.9,3.8,"Protein",31.2],["NZ Protein - Protein-Mallows",230.0,23.5,0.8,0.0,"Protein",50.0],["NZ Whey Protein Isolate",400.0,93.3,0.0,0.0,"Protein",100.0],["NZ Muscle - Whey Protein",126.0,23.9,2.4,2.3,"Protein",32.0],["NZ Muscle - Protein Pancakes - Vanilla Ice Cream",348.3,36.7,46.7,2.5,"Protein",60.0],["NZ Muscle - Fruit Cereal Flavour Whey Protein",407.4,78.1,8.1,7.0,"Protein",27.0],["Nz Muscle - Protein Pancakes",343.4,34.0,45.3,3.0,"Protein",60.0],["NZ Muscle - Nzmuscle vegan protein",360.0,79.6,9.2,0.4,"Protein",25.0],["Nzprotein - Hydro pea protein double chocolate",121.0,21.7,0.9,3.2,"Protein",31.2],["NZProtein - Protein Pancake Mix",360.0,39.6,40.8,4.8,"Protein",25.0],["NZPROTEIN - PEA ISOLATE PROTEIN",390.4,75.0,7.3,9.2,"Protein",100.0],["NZPROTEIN - Micellar Casein Slower Digesting Protein Powder",365.2,80.3,6.0,1.7,"Protein",31.2],["NZProtein - NZ Whey Protein Choc Peanut",422.4,65.9,10.6,11.8,"Protein",31.2],["NZPROTEIN - Whey isolate cookies n cream",358.4,87.4,2.9,1.0,"Protein",31.2],["NZ Protein - NZ Whey Protein Lemon Tart",409.6,78.1,7.7,7.0,"Protein",31.2],["Nz Protein - Pea Isolate Protein Maple Syrup Pancake",401.5,79.0,8.3,9.0,"Protein",31.2],["Nz Protein - Cinamon Donut Protein Powder",411.1,77.8,7.6,7.1,"Protein",31.2],["NZ Protein - Choc raspberry",363.3,85.1,2.6,1.9,"Protein",31.2],["NZ Pies - Köttfärs & Ostpaj",255.0,9.5,20.7,14.8,"Carbs",250.0]]`);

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
