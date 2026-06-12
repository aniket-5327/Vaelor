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
  executiveSummary: "Optimized aesthetic strategy.",
  biologicalContext: "FFMI evaluation ready.",
  scienceBasedRecommendations: ["Recommendation 1"],
  ffmiEvaluation: "20.4",
  estimatedTimeframe: "12 weeks",
  weeklyFatLossOrTargetGain: "0.2kg"
};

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
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });

  // 1. Visit home to set mock local storage
  await page.goto('http://localhost:3000/');
  await page.evaluate((answers, analysis) => {
    localStorage.clear();
    localStorage.setItem("vaelor_food_logs", JSON.stringify([]));
    localStorage.setItem("vaelor_sleep_logs", JSON.stringify([]));
    localStorage.setItem("vaelor_weight_logs", JSON.stringify([]));
    localStorage.setItem("vaelor_onboarding_answers", JSON.stringify(answers));
    localStorage.setItem("vaelor_onboarding_analysis", JSON.stringify(analysis));
    localStorage.setItem("hasSeenIntro", "true");
    localStorage.setItem("hasCompletedOnboarding", "true");
    localStorage.setItem("hasCreatedProfile", "true");
    localStorage.setItem("vaelor_session_active", "true");
  }, mockAnswers, mockAiAnalysis);

  // 2. Go to Nutrition tab and capture screenshot
  console.log("Navigating to Nutrition Screen...");
  await page.goto('http://localhost:3000/preview-nutrition');
  await new Promise(resolve => setTimeout(resolve, 3000));
  await page.addStyleTag({ content: '#debug-overlay-card, #debug-expand-btn { display: none !important; }' });
  const nutritionPath = path.join(artifactDir, `nutrition_screen.png`);
  await page.screenshot({ path: nutritionPath });
  console.log(`Saved screenshot: ${nutritionPath}`);

  console.log("Clicking 'Food Logging' button...");
  const clicked = await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const btn = btns.find(b => b.textContent && b.textContent.includes('Food Logging'));
    if (btn) {
      btn.click();
      return true;
    }
    return false;
  });
  
  if (!clicked) {
    console.error("Could not find 'Food Logging' button!");
  }
  await new Promise(resolve => setTimeout(resolve, 3000)); // wait for navigation and modal transition
  
  // Hiding debug card on progress screen too
  await page.addStyleTag({ content: '#debug-overlay-card, #debug-expand-btn { display: none !important; }' });

  // 4. Multi-state Search dropdown testing
  const searchSelector = 'input[placeholder*="Search food"]';
  await page.waitForSelector(searchSelector, { timeout: 5000 });

  const typeInSearch = async (text: string) => {
    // Click clear button if it is visible
    const clearBtn = await page.$('button.absolute.right-3');
    if (clearBtn) {
      await clearBtn.click();
      await new Promise(resolve => setTimeout(resolve, 300));
    } else {
      await page.click(searchSelector);
      await page.keyboard.down('Control');
      await page.keyboard.press('A');
      await page.keyboard.up('Control');
      await page.keyboard.press('Backspace');
    }
    if (text) {
      await page.type(searchSelector, text);
    }
    await new Promise(resolve => setTimeout(resolve, 1500));
  };

  // State A: Normal Search Results State
  console.log("State A: Typing 'rice' for normal search results...");
  await typeInSearch('rice');
  const searchResultsPath = path.join(artifactDir, `search_results.png`);
  await page.screenshot({ path: searchResultsPath });
  console.log(`Saved screenshot: ${searchResultsPath}`);

  // State B: Empty Search State
  console.log("State B: Typing non-existent term for empty search state...");
  await typeInSearch('xyzqweasd');
  const searchEmptyPath = path.join(artifactDir, `search_empty.png`);
  await page.screenshot({ path: searchEmptyPath });
  console.log(`Saved screenshot: ${searchEmptyPath}`);

  // State C: Long Food-Name Result State
  console.log("State C: Typing 'frankie' for long food-name results...");
  await typeInSearch('frankie');
  const searchLongPath = path.join(artifactDir, `search_long.png`);
  await page.screenshot({ path: searchLongPath });
  console.log(`Saved screenshot: ${searchLongPath}`);

  console.log("\nShutting down browser and server...");
  await browser.close();
  await server.close();
  console.log("Done!");
}

run().catch(err => {
  console.error("Error running visual QA:", err);
  process.exit(1);
});
