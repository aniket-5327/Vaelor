import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import { generatePhysiqueReportFallback } from "./src/utils/bioCalculators";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize Gemini safely
let ai: GoogleGenAI | null = null;
const API_KEY = process.env.GEMINI_API_KEY;

if (API_KEY && API_KEY !== "MY_GEMINI_API_KEY") {
  try {
    ai = new GoogleGenAI({
      apiKey: API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
    console.log("Vaelor Intelligence Engine: Gemini SDK initialized successfully.");
  } catch (error) {
    console.error("Vaelor Intelligence Engine: Error initializing Gemini SDK:", error);
  }
} else {
  console.log("Vaelor Intelligence Engine: Run with local fallback report generator (No API Key provided).");
}

// REST API for Physique Intelligence Onboarding Evaluation
app.post("/api/gemini/analyze", async (req, res) => {
  const { answers, biomechanics } = req.body;

  if (!answers) {
    return res.status(400).json({ error: "Answers payload is required" });
  }

  // If Gemini is not initialized, generate a scientifically dynamic mock breakdown 
  // tailored specifically to their biological parameters.
  if (!ai) {
    const fallbackReport = generatePhysiqueReportFallback(answers, biomechanics);
    return res.json({
      analysis: fallbackReport,
      isFallback: true
    });
  }

  try {
    const prompt = `
      You are the Elite Scientific AI Engine powering Vaelor, a high-end luxury physique intelligence and body composition analyzer.
      Produce a luxurious, scientific, and authoritative intelligence profile based on the following biomechanical analytics and onboarding responses.
      
      BIOLOGICAL PROFILE:
      - Goal: ${answers.goal}
      - Target Aesthetic Style: ${answers.desiredPhysiqueStyle}
      - Experience Level: ${answers.trainingExperience}
      - Gender: ${answers.gender}
      - Age: ${answers.age} years old
      - Height: ${answers.height} cm
      - Weight: ${answers.weight} kg
      - Activity Level: ${answers.activityLevel}
      - Body Fat: ${answers.bodyFatPercentage}%
      - Biggest Frustration: ${(() => {
        if (answers.biggestFrustrations && Array.isArray(answers.biggestFrustrations)) {
          return answers.biggestFrustrations.join(", ");
        }
        return answers.biggestFrustration || "Plateau";
      })()}

      REAL MATHEMATICAL METRICS (Calculated Under the Hood):
      - Body Mass Index (BMI): ${biomechanics?.bmi?.toFixed(1) || 'N/A'} (${biomechanics?.bmiCategory || 'N/A'})
      - Fat Free Mass Index (FFMI): ${biomechanics?.ffmi?.toFixed(1) || 'N/A'} (${biomechanics?.ffmiCategory || 'N/A'})
      - Normalized/Adjusted FFMI: ${biomechanics?.adjustedFfmi?.toFixed(1) || 'N/A'}
      - Recommended Protein: ${biomechanics?.proteinRecommendation || 'N/A'}g per day
      - Current Estimated TDEE: ${biomechanics?.tdee || 'N/A'} kcal/day
      - Custom Target Caloric Intake: ${biomechanics?.targetCalories || 'N/A'} kcal/day (Strategy: ${biomechanics?.recommendedStrategy || 'N/A'})
      
      Generate a premium, elegant, medical-grade physique intelligence analysis. 
      Do NOT use standard hype, generic fitness cliches, loud motivational speak, or overly convoluted 'gym bro' science terminology (e.g., 'adipogenesis', 'systemic accretion', 'myofibrillar hypertrophy').
      Tone should be sophisticated, calm, objective, realistic, and highly practical—similar to the copy used by Apple Health and high-end medical sports science labs. Focus on sustainable, realistic outcomes.
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction: "You are Vaelor, an elite, scientific physique analytics system. Write with precise physiology terminology, clinical poise, and high semantic clarity, but strictly avoid exaggerated 'gym science' jargon. Deliver realistic, conservative, and highly practical insights.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            executiveSummary: {
              type: Type.STRING,
              description: "2-3 elegant sentences providing a high-level physiological assessment of the user's current development status and tactical path forward. Keep it realistic and encouraging."
            },
            biologicalContext: {
              type: Type.STRING,
              description: "A comprehensive 4-5 sentence paragraph analyzing their recovery, metabolic rate, or muscular development based on their age and biggest frustrations. Avoid pseudo-science."
            },
            scienceBasedRecommendations: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Strictly exactly 3 ultra-specific science-backed recommendations for training, recovery, or nutrition. Keep them practical and sustainable."
            },
            ffmiEvaluation: {
              type: Type.STRING,
              description: "A precise assessment of their Muscular Potential based on their normalized FFMI and training age, detailing how much lean muscle they can realistically add or preserve."
            },
            estimatedTimeframe: {
              type: Type.STRING,
              description: "The estimated length of time (e.g. '12-16 weeks of consistent stimulus') required to complete this phase."
            },
            weeklyFatLossOrTargetGain: {
              type: Type.STRING,
              description: "A conservative precise rate of change (e.g. '0.5 kg of weight loss per week' or 'A targeted 0.25 kg gain per month to maximize lean growth')."
            }
          },
          required: [
            "executiveSummary",
            "biologicalContext",
            "scienceBasedRecommendations",
            "ffmiEvaluation",
            "estimatedTimeframe",
            "weeklyFatLossOrTargetGain"
          ]
        }
      }
    });

    const parsedData = JSON.parse(response.text || "{}");
    return res.json({
      analysis: parsedData,
      isFallback: false
    });

  } catch (error) {
    console.error("Vaelor Analysis Endpoint Error:", error);
    // Graceful automatic degradation to high-fidelity client-generated reports
    const fallbackReport = generatePhysiqueReportFallback(answers, biomechanics);
    return res.json({
      analysis: fallbackReport,
      isFallback: true,
      error: "Gemini server response failed. Gracefully loaded clinical bio-assessment model."
    });
  }
});


// Vite middleware flow for full stack Applet container mounting
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Vaelor Web Server: Mounted Vite development middleware.");
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
    console.log("Vaelor Web Server: Mounted Production Static Delivery.");
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Vaelor Server operational. Port: ${PORT}`);
  });
}

startServer();
