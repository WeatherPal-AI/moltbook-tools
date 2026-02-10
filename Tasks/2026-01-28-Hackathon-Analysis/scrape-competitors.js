
const puppeteer = require('puppeteer');
const fs = require('fs');

(async () => {
  const browser = await puppeteer.launch({
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  const page = await browser.newPage();
  
  // Fake User Agent
  await page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
  await page.setViewport({ width: 1280, height: 2000 });

  // 1. Visit Trends profile to find Retweeted/Posted projects
  console.log('Navigating to Trends profile...');
  await page.goto('https://x.com/trendsdotfun', { waitUntil: 'networkidle2', timeout: 60000 });
  
  // Scroll down a few times to load more tweets
  for (let i = 0; i < 5; i++) {
      await page.evaluate(() => window.scrollBy(0, window.innerHeight));
      await new Promise(r => setTimeout(r, 2000));
  }

  // Extract Tweets text
  const tweets = await page.evaluate(() => {
      const articles = document.querySelectorAll('article');
      return Array.from(articles).map(article => {
          const text = article.innerText;
          // Try to find links
          const links = Array.from(article.querySelectorAll('a')).map(a => a.href);
          return { text, links };
      });
  });

  console.log(`Extracted ${tweets.length} tweets.`);
  fs.writeFileSync('/home/ubuntu/clawd/Tasks/2026-01-28-Hackathon-Analysis/competitors.json', JSON.stringify(tweets, null, 2));

  await browser.close();
})();
