import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["8 Acres - Organic ground beef",160.0,21.0,0.0,8.0,"Protein",100.0],["8 Acres - Boeuf nourri à l’herbe",220.0,19.0,0.0,15.0,"Protein",100.0],["8 Acres - Grass Fed and Finished Extra Lean Ground Beed",160.0,21.0,0.0,8.0,"Carbs",100.0],["8Acres - Beef Organique",220.0,19.0,0.0,15.0,"Protein",100.0],["8 acres - Extra lean ground beef",160.0,21.0,0.0,8.0,"Protein",100.0],["8 Acres - Grassfed And Grass Finished Beef",205.9,19.4,0.0,13.5,"Protein",170.0],["8 Acres - Organic Beef Hot Dog",260.0,12.0,8.0,20.0,"Protein",50.0],["8 Acres - Beef burger",256.6,18.6,0.9,19.5,"Protein",113.0],["8 Acres - Grass Fed Beef",220.0,19.0,0.0,15.0,"Protein",100.0],["8 Acres - Grass Fed And Grass Finished Extra Lean Ground Beef",160.0,21.0,0.0,8.0,"Protein",100.0]]`);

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
