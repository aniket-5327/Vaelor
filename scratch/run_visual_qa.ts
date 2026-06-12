import { createServer } from 'vite';
import puppeteer from 'puppeteer';
import path from 'path';

const artifactDir = 'C:/Users/anike/.gemini/antigravity/brain/ebb75b82-89ad-4e03-867f-e1d33d960ec1';

const mockAnswers = {
  firstName: "Julian",
  goal: "Aesthetic Physique",
  gender: "male",
  age: 28,
  height: 180,
  weight: 78,
  activityLevel: "Moderately Active",
  bodyFatPercentage: 14,
  trainingExperience: "1–2 Years",
  biggestFrustrations: ["Plateaued progress", "Lack of clear structure"],
  desiredPhysiqueStyle: "Lean & Athletic with functional muscle mass"
};

const mockAiAnalysis = {
  executiveSummary: "Your baseline statistics indicate a solid metabolic foundation. Your training experience combined with your target to achieve an aesthetic physique necessitates an optimized strategy focused on lean tissue accretion while minimizing fat spillover.",
  biologicalContext: "Your current Body Fat Percentage of 14% at 78kg places your Lean Body Mass (LBM) at approximately 67kg. This is an excellent starting point for an intermediate lifter to engage in a slight hyper-caloric state.",
  scienceBasedRecommendations: [
    "Implement progressive overload on compound lifts.",
    "Maintain protein intake between 1.8g - 2.2g per kg of body weight.",
    "Prioritize 7-8 hours of sleep for optimal endocrine function and recovery.",
    "Cycle carbohydrates around your training window for maximum glycogen replenishment."
  ],
  ffmiEvaluation: "Your estimated FFMI is 20.4. This places you in the upper-intermediate bracket, indicating a solid foundation of muscle mass with significant room for natural growth.",
  estimatedTimeframe: "12 - 16 weeks to add sustainable lean mass.",
  weeklyFatLossOrTargetGain: "Target approximately 0.2kg - 0.3kg of total weight gain per week to maximize muscle protein synthesis while mitigating fat accumulation."
};

function generateLogs(daysCount: number, sparse: boolean = false) {
  const foodLogs: any[] = [];
  const sleepLogs: any[] = [];
  const weightLogs: any[] = [];
  
  const now = Date.now();
  const msPerDay = 24 * 60 * 60 * 1000;
  
  const uuid = () => Math.random().toString(36).substring(2, 15);
  
  const daysToLog = sparse ? [0, 4] : Array.from({ length: daysCount }, (_, i) => i);
  
  daysToLog.forEach(d => {
    const timestamp = now - d * msPerDay;
    
    // Add food log (close to targets)
    // Target: Cal 2850, Pro 138, Carb 390, Fat 82
    foodLogs.push({
      id: `food-${d}-${uuid()}`,
      name: "Standard Meal Block",
      calories: 2850,
      protein: 138,
      carbs: 390,
      fats: 82,
      timestamp: timestamp
    });
    
    // Add sleep log (Good sleep, 7.5 hours)
    sleepLogs.push({
      id: `sleep-${d}-${uuid()}`,
      totalMinutes: 460, // 7h 40m
      quality: "Good",
      timestamp: timestamp
    });
    
    // Add weight log (78.0kg base, slowly gaining 0.05kg/day if Lean Bulk)
    weightLogs.push({
      id: `weight-${d}-${uuid()}`,
      weight: 78.0 + (daysCount - d) * 0.05,
      timestamp: timestamp
    });
  });
  
  return { foodLogs, sleepLogs, weightLogs };
}

const states = [
  { name: 'empty', logs: generateLogs(0) },
  { name: 'day3', logs: generateLogs(3) },
  { name: 'day7', logs: generateLogs(7) },
  { name: 'day30', logs: generateLogs(30) },
  { name: 'sparse', logs: generateLogs(0, true) }
];

async function run() {
  console.log("Starting Vite Dev Server...");
  const server = await createServer({
    server: { port: 3000 }
  });
  await server.listen();
  console.log("Vite Dev Server started at http://localhost:3000");

  console.log("Launching browser...");
  const browser = await puppeteer.launch({
    headless: true,
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  const page = await browser.newPage();
  // Emulate a mobile screen width but a tall height to reveal all scrollable content
  await page.setViewport({ width: 390, height: 1800, isMobile: true, hasTouch: true });

  for (const state of states) {
    console.log(`\n=== Visual QA State: ${state.name.toUpperCase()} ===`);
    
    // Go to main domain to inject local storage
    await page.goto('http://localhost:3000/');
    
    // Inject mock logs into local storage
    await page.evaluate((logs, answers, analysis) => {
      localStorage.clear();
      localStorage.setItem("vaelor_food_logs", JSON.stringify(logs.foodLogs));
      localStorage.setItem("vaelor_sleep_logs", JSON.stringify(logs.sleepLogs));
      localStorage.setItem("vaelor_weight_logs", JSON.stringify(logs.weightLogs));
      localStorage.setItem("vaelor_onboarding_answers", JSON.stringify(answers));
      localStorage.setItem("vaelor_onboarding_analysis", JSON.stringify(analysis));
      localStorage.setItem("hasSeenIntro", "true");
      localStorage.setItem("hasCompletedOnboarding", "true");
      localStorage.setItem("hasCreatedProfile", "true");
      localStorage.setItem("vaelor_session_active", "true");
    }, state.logs, mockAnswers, mockAiAnalysis);
    
    // Take recovery screen screenshot
    console.log("Capturing Recovery Screen...");
    await page.goto('http://localhost:3000/preview-recovery');
    await new Promise(resolve => setTimeout(resolve, 4500)); // wait for animations to complete
    await page.addStyleTag({ content: '#debug-overlay-card, #debug-expand-btn { display: none !important; }' });
    const recoveryPath = path.join(artifactDir, `recovery_${state.name}.png`);
    await page.screenshot({ path: recoveryPath });
    console.log(`Saved screenshot: ${recoveryPath}`);
    
    // Take weekly report screenshot
    console.log("Capturing Weekly Report Screen...");
    await page.goto('http://localhost:3000/preview-weekly-report');
    await new Promise(resolve => setTimeout(resolve, 4500)); // wait for animations to complete
    await page.addStyleTag({ content: '#debug-overlay-card, #debug-expand-btn { display: none !important; }' });
    const weeklyPath = path.join(artifactDir, `weekly_${state.name}.png`);
    await page.screenshot({ path: weeklyPath });
    console.log(`Saved screenshot: ${weeklyPath}`);
  }

  console.log("\nShutting down browser and server...");
  await browser.close();
  await server.close();
  console.log("Done!");
}

run().catch(err => {
  console.error("Error running visual QA:", err);
  process.exit(1);
});
