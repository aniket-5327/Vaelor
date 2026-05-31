import puppeteer from 'puppeteer';

(async () => {
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  const page = await browser.newPage();
  
  page.on('console', msg => {
    console.log(`BROWSER_CONSOLE_[${msg.type().toUpperCase()}]:`, msg.text());
    if (msg.type() === 'error') {
      console.log('LOCATION:', msg.location());
    }
  });

  page.on('pageerror', error => {
    console.log('PAGE_ERROR:', error.message);
    console.log('STACK:', error.stack);
  });

  page.on('requestfailed', request => {
    console.log('REQUEST_FAILED:', request.url(), request.failure()?.errorText);
  });

  try {
    await page.goto('http://localhost:3000', { waitUntil: 'load', timeout: 10000 });
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // ADDED LOGIC FOR OVERLAY
    const overlay = await page.evaluate(() => {
      const el = document.querySelector('vite-error-overlay');
      if (el && el.shadowRoot) {
        return el.shadowRoot.innerHTML;
      }
      return null;
    });
    if (overlay) {
      console.log('VITE_ERROR_OVERLAY:', overlay);
    } else {
      console.log('NO VITE OVERLAY');
    }
  } catch (e) {
    console.log('GOTO_ERROR:', e.message);
  }

  await browser.close();
})();
