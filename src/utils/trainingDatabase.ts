/**
 * Training Exercise Database.
 * Curated common movements, not an exhaustive library — start small, grow as
 * real usage shows gaps (see docs/project/CLAUDE_MEMORY.md Session 7, Risk:
 * "exercise-database scope creep").
 */

import { Exercise } from "../types";

export const TRAINING_DATABASE: Exercise[] = [
  // ─── Chest ──────────────────────────────────────────────────────────────
  { name: "Barbell Bench Press", muscleGroup: "Chest", equipment: "Barbell" },
  { name: "Incline Barbell Bench Press", muscleGroup: "Chest", equipment: "Barbell" },
  { name: "Decline Barbell Bench Press", muscleGroup: "Chest", equipment: "Barbell" },
  { name: "Dumbbell Bench Press", muscleGroup: "Chest", equipment: "Dumbbell" },
  { name: "Incline Dumbbell Press", muscleGroup: "Chest", equipment: "Dumbbell" },
  { name: "Dumbbell Fly", muscleGroup: "Chest", equipment: "Dumbbell" },
  { name: "Cable Fly", muscleGroup: "Chest", equipment: "Cable" },
  { name: "Machine Chest Press", muscleGroup: "Chest", equipment: "Machine" },
  { name: "Pec Deck", muscleGroup: "Chest", equipment: "Machine" },
  { name: "Push-Up", muscleGroup: "Chest", equipment: "Bodyweight" },
  { name: "Dip (Chest-Focused)", muscleGroup: "Chest", equipment: "Bodyweight" },

  // ─── Back ───────────────────────────────────────────────────────────────
  { name: "Deadlift", muscleGroup: "Back", equipment: "Barbell" },
  { name: "Barbell Row", muscleGroup: "Back", equipment: "Barbell" },
  { name: "Pendlay Row", muscleGroup: "Back", equipment: "Barbell" },
  { name: "T-Bar Row", muscleGroup: "Back", equipment: "Barbell" },
  { name: "Dumbbell Row", muscleGroup: "Back", equipment: "Dumbbell" },
  { name: "Lat Pulldown", muscleGroup: "Back", equipment: "Cable" },
  { name: "Seated Cable Row", muscleGroup: "Back", equipment: "Cable" },
  { name: "Face Pull", muscleGroup: "Back", equipment: "Cable" },
  { name: "Machine Row", muscleGroup: "Back", equipment: "Machine" },
  { name: "Pull-Up", muscleGroup: "Back", equipment: "Bodyweight" },
  { name: "Chin-Up", muscleGroup: "Back", equipment: "Bodyweight" },
  { name: "Inverted Row", muscleGroup: "Back", equipment: "Bodyweight" },
  { name: "Hyperextension", muscleGroup: "Back", equipment: "Bodyweight" },

  // ─── Shoulders ──────────────────────────────────────────────────────────
  { name: "Overhead Press", muscleGroup: "Shoulders", equipment: "Barbell" },
  { name: "Push Press", muscleGroup: "Shoulders", equipment: "Barbell" },
  { name: "Dumbbell Shoulder Press", muscleGroup: "Shoulders", equipment: "Dumbbell" },
  { name: "Arnold Press", muscleGroup: "Shoulders", equipment: "Dumbbell" },
  { name: "Lateral Raise", muscleGroup: "Shoulders", equipment: "Dumbbell" },
  { name: "Front Raise", muscleGroup: "Shoulders", equipment: "Dumbbell" },
  { name: "Rear Delt Fly", muscleGroup: "Shoulders", equipment: "Dumbbell" },
  { name: "Cable Lateral Raise", muscleGroup: "Shoulders", equipment: "Cable" },
  { name: "Machine Shoulder Press", muscleGroup: "Shoulders", equipment: "Machine" },
  { name: "Shrug", muscleGroup: "Shoulders", equipment: "Dumbbell" },

  // ─── Arms ───────────────────────────────────────────────────────────────
  { name: "Barbell Curl", muscleGroup: "Arms", equipment: "Barbell" },
  { name: "EZ-Bar Curl", muscleGroup: "Arms", equipment: "Barbell" },
  { name: "Dumbbell Curl", muscleGroup: "Arms", equipment: "Dumbbell" },
  { name: "Hammer Curl", muscleGroup: "Arms", equipment: "Dumbbell" },
  { name: "Incline Dumbbell Curl", muscleGroup: "Arms", equipment: "Dumbbell" },
  { name: "Cable Curl", muscleGroup: "Arms", equipment: "Cable" },
  { name: "Preacher Curl", muscleGroup: "Arms", equipment: "Machine" },
  { name: "Close-Grip Bench Press", muscleGroup: "Arms", equipment: "Barbell" },
  { name: "Skull Crusher", muscleGroup: "Arms", equipment: "Barbell" },
  { name: "Overhead Triceps Extension", muscleGroup: "Arms", equipment: "Dumbbell" },
  { name: "Triceps Pushdown", muscleGroup: "Arms", equipment: "Cable" },
  { name: "Dip (Triceps-Focused)", muscleGroup: "Arms", equipment: "Bodyweight" },

  // ─── Legs ───────────────────────────────────────────────────────────────
  { name: "Back Squat", muscleGroup: "Legs", equipment: "Barbell" },
  { name: "Front Squat", muscleGroup: "Legs", equipment: "Barbell" },
  { name: "Romanian Deadlift", muscleGroup: "Legs", equipment: "Barbell" },
  { name: "Barbell Hip Thrust", muscleGroup: "Legs", equipment: "Barbell" },
  { name: "Walking Lunge", muscleGroup: "Legs", equipment: "Dumbbell" },
  { name: "Bulgarian Split Squat", muscleGroup: "Legs", equipment: "Dumbbell" },
  { name: "Goblet Squat", muscleGroup: "Legs", equipment: "Dumbbell" },
  { name: "Leg Press", muscleGroup: "Legs", equipment: "Machine" },
  { name: "Leg Extension", muscleGroup: "Legs", equipment: "Machine" },
  { name: "Leg Curl", muscleGroup: "Legs", equipment: "Machine" },
  { name: "Hip Adduction Machine", muscleGroup: "Legs", equipment: "Machine" },
  { name: "Hip Abduction Machine", muscleGroup: "Legs", equipment: "Machine" },
  { name: "Standing Calf Raise", muscleGroup: "Legs", equipment: "Machine" },
  { name: "Seated Calf Raise", muscleGroup: "Legs", equipment: "Machine" },
  { name: "Bodyweight Squat", muscleGroup: "Legs", equipment: "Bodyweight" },
  { name: "Glute Bridge", muscleGroup: "Legs", equipment: "Bodyweight" },

  // ─── Core ───────────────────────────────────────────────────────────────
  { name: "Plank", muscleGroup: "Core", equipment: "Bodyweight" },
  { name: "Hanging Leg Raise", muscleGroup: "Core", equipment: "Bodyweight" },
  { name: "Cable Crunch", muscleGroup: "Core", equipment: "Cable" },
  { name: "Ab Wheel Rollout", muscleGroup: "Core", equipment: "Bodyweight" },
  { name: "Russian Twist", muscleGroup: "Core", equipment: "Bodyweight" },
  { name: "Sit-Up", muscleGroup: "Core", equipment: "Bodyweight" },
  { name: "Side Plank", muscleGroup: "Core", equipment: "Bodyweight" },
  { name: "Woodchopper", muscleGroup: "Core", equipment: "Cable" },

  // ─── Full Body ──────────────────────────────────────────────────────────
  { name: "Barbell Clean and Press", muscleGroup: "Full Body", equipment: "Barbell" },
  { name: "Kettlebell Swing", muscleGroup: "Full Body", equipment: "Dumbbell" },
  { name: "Burpee", muscleGroup: "Full Body", equipment: "Bodyweight" },
  { name: "Farmer's Carry", muscleGroup: "Full Body", equipment: "Dumbbell" },
];
