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
  desiredPhysiqueStyle: "Lean & Athletic with functional muscle mass",
  weightUnit: "kg",
  heightUnit: "cm"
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
  page.on('console', msg => console.log('PAGE LOG:', msg.text()));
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

  const captureSection = async (subRoute: string, name: string) => {
    console.log(`Navigating to profile section: ${subRoute || "main"}...`);
    await page.goto(`http://localhost:3000/preview-profile${subRoute}`);
    await new Promise(resolve => setTimeout(resolve, 2000));
    await page.addStyleTag({ content: '#debug-overlay-card, #debug-expand-btn { display: none !important; }' });
    const screenshotPath = path.join(artifactDir, `profile_${name}.png`);
    await page.screenshot({ path: screenshotPath });
    console.log(`Saved screenshot: ${screenshotPath}`);
  };

  // Capture Main Profile Drawer
  await captureSection('', 'drawer');

  // Capture Edit Profile Menu
  await captureSection('/edit', 'edit');

  // Capture Settings
  await captureSection('/settings', 'settings');

  // Capture Account Management
  await captureSection('/account', 'account');

  // Capture About Page
  await captureSection('/about', 'about');

  // Capture Logout Confirmation
  await captureSection('/logout_confirm', 'logout_confirm');

  // Capture Erase Data Modal
  console.log("Triggering Erase Data confirmation modal...");
  await page.goto('http://localhost:3000/preview-profile/account');
  
  let attempts = 0;
  let buttonsText: string[] = [];
  while (attempts < 10) {
    await new Promise(resolve => setTimeout(resolve, 1000));
    buttonsText = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('button')).map(b => b.textContent?.trim() || '');
    });
    if (buttonsText.length > 0) {
      break;
    }
    attempts++;
  }
  console.log(`Found buttons after ${attempts}s:`, JSON.stringify(buttonsText));

  await page.addStyleTag({ content: '#debug-overlay-card, #debug-expand-btn { display: none !important; }' });
  const clicked = await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const btn = btns.find(b => b.textContent && b.textContent.trim().toLowerCase().includes('erase all data'));
    if (btn) {
      btn.click();
      return true;
    }
    return false;
  });
  if (clicked) {
    await new Promise(resolve => setTimeout(resolve, 1000)); // wait for modal transition
    const modalPath = path.join(artifactDir, 'profile_erase_modal.png');
    await page.screenshot({ path: modalPath });
    console.log(`Saved screenshot: ${modalPath}`);
  } else {
    console.error("Could not find 'Erase All Data' button!");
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
