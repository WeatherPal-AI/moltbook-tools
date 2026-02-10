
const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');

(async () => {
  const browser = await puppeteer.launch({
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const urls = [
    { name: 'our_project', url: 'https://x.com/voiverse_ai/status/2016114769900835056' },
    { name: 'hackathon_rules', url: 'https://x.com/trendsdotfun/status/2013570113430265869' },
    { name: 'competitors_feed', url: 'https://x.com/trendsdotfun' }
  ];

  const outputDir = '/home/ubuntu/clawd/Tasks/2026-01-28-Hackathon-Analysis/artifacts';
  if (!fs.existsSync(outputDir)){
      fs.mkdirSync(outputDir, { recursive: true });
  }

  console.log('Starting X.com Probe...');

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 2000 });
    
    // Try to set a generic user agent to look less like a bot
    await page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');

    for (const item of urls) {
        console.log(`Navigating to ${item.name}...`);
        try {
            await page.goto(item.url, { waitUntil: 'networkidle2', timeout: 30000 });
            // Wait a bit for potential JS rendering
            await new Promise(r => setTimeout(r, 5000));
            
            const screenshotPath = path.join(outputDir, `${item.name}.png`);
            await page.screenshot({ path: screenshotPath });
            console.log(`Saved screenshot: ${screenshotPath}`);
        } catch (e) {
            console.error(`Failed to load ${item.name}:`, e.message);
        }
    }

  } catch (error) {
    console.error('Global Error:', error);
  } finally {
    await browser.close();
  }
})();
