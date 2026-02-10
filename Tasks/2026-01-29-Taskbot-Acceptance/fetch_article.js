
const puppeteer = require('puppeteer');
const fs = require('fs');

(async () => {
  const browser = await puppeteer.launch({
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  const page = await browser.newPage();
  await page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
  
  try {
    console.log('Navigating to WeChat article...');
    await page.goto('https://mp.weixin.qq.com/s/Aa90V25Vtt1WtQ-6RrzcUQ', { waitUntil: 'networkidle2' });
    
    // Extract text from the main article container
    const text = await page.evaluate(() => {
      const content = document.querySelector('#js_content');
      return content ? content.innerText : 'Content not found';
    });
    
    fs.writeFileSync('article_content.txt', text);
    console.log('Content saved to article_content.txt');
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await browser.close();
  }
})();
