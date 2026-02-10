
const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');

(async () => {
  const browser = await puppeteer.launch({
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const url = 'https://ise-mvp.vercel.app/';
  const outputDir = '/home/ubuntu/clawd/Tasks/2026-01-28-ISE-MVP-Acceptance/artifacts';
  
  if (!fs.existsSync(outputDir)){
      fs.mkdirSync(outputDir, { recursive: true });
  }

  console.log('Starting UI Validation...');

  try {
    const page = await browser.newPage();
    
    // Test 1: Desktop View
    console.log('Testing Desktop View...');
    await page.setViewport({ width: 1920, height: 1080 });
    await page.goto(url, { waitUntil: 'networkidle0' });
    await page.screenshot({ path: path.join(outputDir, 'desktop-home.png'), fullPage: false });
    
    // Check for Critical Elements (Title)
    const title = await page.title();
    console.log(`Page Title: ${title}`);
    
    // Check if Onboarding elements exist (since it's a fresh visit)
    const hasOnboarding = await page.$('h1');
    const h1Text = hasOnboarding ? await page.evaluate(el => el.textContent, hasOnboarding) : 'Not Found';
    console.log(`H1 Text: ${h1Text}`);

    // Test 2: Mobile View (Responsive Check)
    console.log('Testing Mobile View...');
    await page.setViewport({ width: 375, height: 667, isMobile: true });
    await page.reload({ waitUntil: 'networkidle0' });
    await page.screenshot({ path: path.join(outputDir, 'mobile-home.png'), fullPage: false });

    console.log('Validation Complete. Artifacts saved.');

  } catch (error) {
    console.error('Validation Failed:', error);
  } finally {
    await browser.close();
  }
})();
