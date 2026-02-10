
const puppeteer = require('puppeteer');
const fs = require('fs');

(async () => {
  const browser = await puppeteer.launch({
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  const page = await browser.newPage();
  await page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
  await page.setViewport({ width: 1280, height: 2000 });

  const targetUrl = 'https://x.com/trendsdotfun/status/2013570113430265869';
  console.log(`Navigating to ${targetUrl}...`);
  
  await page.goto(targetUrl, { waitUntil: 'networkidle2', timeout: 60000 });
  await new Promise(r => setTimeout(r, 5000)); // Wait for replies to load

  // Scroll to load replies
  for (let i = 0; i < 10; i++) {
      await page.evaluate(() => window.scrollBy(0, window.innerHeight));
      await new Promise(r => setTimeout(r, 1500));
  }

  // Extract Main Tweet + Replies
  const data = await page.evaluate(() => {
      // 1. Main Tweet Content
      const mainTweetEl = document.querySelector('article[data-testid="tweet"]');
      const mainText = mainTweetEl ? mainTweetEl.innerText : "Main Tweet Not Found";

      // 2. Replies (Competitors)
      // Look for all articles that are NOT the main tweet
      const replies = Array.from(document.querySelectorAll('article')).filter(el => el !== mainTweetEl).map(article => {
          const text = article.innerText;
          const userEl = article.querySelector('div[data-testid="User-Name"]');
          const user = userEl ? userEl.innerText.split('\n')[0] : "Unknown";
          const handle = userEl ? (userEl.innerText.match(/@\w+/) || [])[0] : "Unknown";
          
          // Find links (project links)
          const links = Array.from(article.querySelectorAll('a'))
              .map(a => a.href)
              .filter(href => !href.includes('/status/') && !href.includes('/hashtag/') && !href.includes('/cashtag/'));

          return { user, handle, text, links };
      });

      return { mainText, replies };
  });

  console.log(`Extracted Main Tweet and ${data.replies.length} replies.`);
  fs.writeFileSync('/home/ubuntu/clawd/Tasks/2026-01-28-Hackathon-Analysis/hackathon_data.json', JSON.stringify(data, null, 2));

  await browser.close();
})();
