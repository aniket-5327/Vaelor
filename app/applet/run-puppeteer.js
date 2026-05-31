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
    console.log('PAGE_ERROR_MESSAGE:', error.message);
    console.log('STACK:', error.stack);
  });

  try {
    const response = await page.goto('http://localhost:3000', { waitUntil: 'load', timeout: 10000 });
    console.log('GOTO_RESPONSE:', response ? response.status() : 'null');

    await new Promise(resolve => setTimeout(resolve, 3000));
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
      console.log('NO_OVERLAY');
      const text = await page.evaluate(() => document.body.innerText.substring(0, 500));
      console.log('BODY:', text);
    }
  } catch (e) {
    console.log('GOTO_ERROR:', e.message);
  }

  await browser.close();
})();
