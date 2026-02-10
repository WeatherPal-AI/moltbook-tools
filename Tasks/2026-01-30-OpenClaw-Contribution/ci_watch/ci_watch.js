const fs = require('fs');
const path = require('path');
const puppeteer = require('/home/ubuntu/clawd/Tasks/2026-01-28-Hackathon-Analysis/node_modules/puppeteer');

const URL = 'https://github.com/openclaw/openclaw/pull/4684';
const OUT_PNG = path.join(__dirname, 'ci_status.png');
const OUT_MD = path.join(__dirname, 'ci_report.md');

function normalizeStatus(raw, className) {
  const text = (raw || '').toLowerCase();
  const cls = (className || '').toLowerCase();

  if (text.includes('in progress') || text.includes('queued') || cls.includes('pending') || cls.includes('inprogress')) {
    return 'Running';
  }
  if (text.includes('successful') || text.includes('success') || cls.includes('success')) {
    return 'Passed';
  }
  if (text.includes('failure') || text.includes('failed') || text.includes('cancelled') || cls.includes('failure') || cls.includes('cancel')) {
    return 'Failed';
  }
  return 'Unknown';
}

(async () => {
  let executablePath = puppeteer.executablePath();
  try {
    const cacheRoot = '/home/ubuntu/.cache/puppeteer/chrome-headless-shell';
    const entries = fs.readdirSync(cacheRoot, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    if (entries.length) {
      const latest = entries[entries.length - 1];
      const candidate = path.join(
        cacheRoot,
        latest,
        'chrome-headless-shell-linux64',
        'chrome-headless-shell'
      );
      if (fs.existsSync(candidate)) {
        executablePath = candidate;
      }
    }
  } catch {
    // Fall back to Puppeteer's default executable path.
  }

  const browser = await puppeteer.launch({
    headless: true,
    ignoreDefaultArgs: ['--enable-crashpad'],
    args: [
      '--no-sandbox',
      '--disable-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--no-zygote',
      '--disable-crashpad',
      '--disable-breakpad',
      '--disable-crash-reporter',
      '--disable-seccomp-filter-sandbox',
      '--disable-extensions',
      '--single-process',
    ],
    executablePath,
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1400, height: 900, deviceScaleFactor: 2 });

    await page.goto(URL, { waitUntil: 'networkidle2' });

    // Navigate to the Checks tab to ensure the list is visible.
    const checksTabSelectors = [
      'a#checks-tab',
      'a[data-tab-item="checks-tab"]',
      'a[href$="/checks"]',
    ];

    let checksTabFound = false;
    for (const sel of checksTabSelectors) {
      const el = await page.$(sel);
      if (el) {
        checksTabFound = true;
        await Promise.all([
          page.waitForNavigation({ waitUntil: 'networkidle2' }).catch(() => null),
          el.click(),
        ]);
        break;
      }
    }

    if (!checksTabFound) {
      // If we couldn't find the tab, try direct navigation.
      await page.goto(`${URL}/checks`, { waitUntil: 'networkidle2' });
    }

    // Wait for the checks list to appear.
    const checksListSelector = 'div.js-checks-list, div[data-checks-list], div#checks';
    await page.waitForSelector(checksListSelector, { timeout: 30000 });

    const results = await page.evaluate(() => {
      const containers = document.querySelectorAll('div.js-checks-list, div[data-checks-list], div#checks');
      const container = containers.length ? containers[0] : document.body;
      const items = container.querySelectorAll('li.checks-list-item, div.checks-list-item, div.check-run');

      const parsed = [];
      items.forEach((item) => {
        const nameEl = item.querySelector('.checks-list-item-name, .Link--primary, summary .Link--primary, h3, [data-testid="check-run-title"], a');
        const name = nameEl ? nameEl.textContent.trim().replace(/\s+/g, ' ') : 'Unknown Check';
        const statusEl = item.querySelector('svg[aria-label], span[aria-label], .octicon');
        const aria = statusEl ? (statusEl.getAttribute('aria-label') || '') : '';
        parsed.push({
          name,
          aria,
          className: item.className,
        });
      });

      return parsed;
    });

    const grouped = { Running: [], Passed: [], Failed: [], Unknown: [] };
    for (const item of results) {
      const status = normalizeStatus(item.aria, item.className);
      grouped[status].push(item.name);
    }

    // Screenshot checks area.
    const checksArea = await page.$(checksListSelector);
    if (checksArea) {
      await checksArea.screenshot({ path: OUT_PNG });
    } else {
      await page.screenshot({ path: OUT_PNG, fullPage: true });
    }

    const lines = [];
    lines.push('# CI Status Report');
    lines.push('');
    lines.push(`Source: ${URL}`);
    lines.push(`Captured: ${new Date().toISOString()}`);
    lines.push('');

    for (const [status, list] of Object.entries(grouped)) {
      lines.push(`## ${status}`);
      if (list.length === 0) {
        lines.push('- (none)');
      } else {
        list.forEach((name) => {
          lines.push(`- ${name}`);
        });
      }
      lines.push('');
    }

    fs.writeFileSync(OUT_MD, lines.join('\n'), 'utf8');
  } finally {
    await browser.close();
  }
})();
