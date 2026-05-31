import puppeteer from 'puppeteer';

(async () => {
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  const page = await browser.newPage();

  page.on('pageerror', error => {
    console.log('PAGE_ERROR_MESSAGE:', error.message);
    console.log('STACK:', error.stack);
  });

  try {
    await page.goto('http://localhost:3000', { waitUntil: 'load', timeout: 8000 });
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    // Evaluate for Vite overlay
    const overlayText = await page.evaluate(() => {
      const el = document.querySelector('vite-error-overlay');
      if (el && el.shadowRoot) {
        return el.shadowRoot.innerHTML;
      }
      return null;
    });
    if (overlayText) {
      console.log('VITE_ERROR_OVERLAY:', overlayText);
    }
    
    // Fallback: check anything rendering with error text
    const bodyText = await page.evaluate(() => document.body.innerText);
    console.log('BODY_TEXT_SNIPPET:', bodyText.substring(0, 500));
  } catch (e) {
    console.log('GOTO_ERROR:', e.message);
  }

  await browser.close();
})();
