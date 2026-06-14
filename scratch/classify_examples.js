// Reimplementation mirrors src/utils/physiqueClassification.ts exactly (for smoke-checking output only)
const FFMI_ATHLETIC_THRESHOLD = { female: 16, maleOrOther: 20 };
const AVG_BODY_FAT_PERCENT = { female: 22, maleOrOther: 15 };
const CONFIDENCE_SENSITIVITY = 0.25;

function axisConfidence(value, threshold) {
  const relativeDistance = Math.abs(value - threshold) / threshold;
  return Math.min(1, relativeDistance / CONFIDENCE_SENSITIVITY);
}

function classifyPhysique(adjustedFfmi, bodyFatPercentage, gender) {
  const genderKey = gender === 'female' ? 'female' : 'maleOrOther';
  const muscularityThreshold = FFMI_ATHLETIC_THRESHOLD[genderKey];
  const adiposityThreshold = AVG_BODY_FAT_PERCENT[genderKey];

  const muscularity = adjustedFfmi >= muscularityThreshold ? 'high' : 'low';
  const adiposity = bodyFatPercentage >= adiposityThreshold ? 'high' : 'low';

  const quadrant =
    muscularity === 'low'
      ? (adiposity === 'low' ? 'LowMuscleLowFat' : 'LowMuscleHighFat')
      : (adiposity === 'low' ? 'HighMuscleLowFat' : 'HighMuscleHighFat');

  const confidence = Math.min(
    axisConfidence(adjustedFfmi, muscularityThreshold),
    axisConfidence(bodyFatPercentage, adiposityThreshold)
  );

  return { quadrant, confidence: Math.round(confidence * 1000) / 1000 };
}

const examples = [
  { label: 'Male, lean & trained', gender: 'male', adjustedFfmi: 22, bodyFatPercentage: 12 },
  { label: 'Female, skinny-fat', gender: 'female', adjustedFfmi: 15, bodyFatPercentage: 28 },
  { label: 'Male, low muscle / soft', gender: 'male', adjustedFfmi: 16, bodyFatPercentage: 25 },
  { label: 'Female, athletic', gender: 'female', adjustedFfmi: 19, bodyFatPercentage: 18 },
  { label: 'Male, exactly on both thresholds (20 FFMI / 15% BF)', gender: 'male', adjustedFfmi: 20, bodyFatPercentage: 15 },
  { label: 'Female, exactly on both thresholds (16 FFMI / 22% BF)', gender: 'female', adjustedFfmi: 16, bodyFatPercentage: 22 },
  { label: 'Male, just under both thresholds (19.9 / 14.9%)', gender: 'male', adjustedFfmi: 19.9, bodyFatPercentage: 14.9 },
  { label: 'Female, bulky', gender: 'female', adjustedFfmi: 24, bodyFatPercentage: 30 },
  { label: 'Male, skinny', gender: 'male', adjustedFfmi: 17, bodyFatPercentage: 10 },
  { label: 'Female, near adiposity boundary (21.5% BF)', gender: 'female', adjustedFfmi: 21, bodyFatPercentage: 21.5 },
];

for (const ex of examples) {
  const result = classifyPhysique(ex.adjustedFfmi, ex.bodyFatPercentage, ex.gender);
  console.log(JSON.stringify({ ...ex, ...result }));
}
