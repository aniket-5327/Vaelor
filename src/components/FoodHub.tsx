/**
 * FoodHub — Food logging hub component.
 *
 * Phase B target: all food state, NI, manual entry, templates, and barcode
 * scanner will be extracted from ProgressScreen into this component.
 * Rendered from NutritionScreen once migration is complete.
 *
 * Currently a placeholder — no logic has been moved yet.
 */

import { OnboardingAnswers, FoodLog } from "../types";
import { FoodFlow } from "./NutritionScreen";

export interface FoodHubProps {
  answers: OnboardingAnswers;
  foodLogs: FoodLog[];
  biomechanics: any;
  onAddFoodLog: (log: FoodLog) => void;
  activeFlow: FoodFlow | null;
  onFlowConsumed: () => void;
}

export default function FoodHub(_props: FoodHubProps) {
  return null;
}
