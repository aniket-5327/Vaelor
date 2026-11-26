import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["yümkies - Power Chip Cookies",333.3,38.9,2.8,19.4,"Snacks",36.0],["YMMY! PROTEIN BAR - COOKIES 'N CREAM",694.4,32.8,41.4,17.2,"Protein",58.0],["YMMY - HIGH PROTEIN BAR CHOCOLATE CARAMEL",400.0,36.4,36.4,14.5,"Protein",55.0],["YMMY - HIGH PROTEIN BAR CHOCOLATE PEANUT CARAMEL",400.0,36.4,34.5,16.4,"Protein",55.0],["YMMY - Cookie Dough Protein Bar",400.0,36.4,36.4,14.5,"Protein",55.0]]`);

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
