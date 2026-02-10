const fs = require('fs');
const { execSync } = require('child_process');

const STATE_FILE = '/home/ubuntu/clawd/Tasks/monitor-pr/pr_state.json';
const PR_URL = 'https://api.github.com/repos/justDance-everybody/ise-mvp/pulls/2';
// User ID from previous context: 345396984 (Telegram)
const TELEGRAM_USER_ID = '345396984';

async function checkPR() {
  try {
    // Fetch PR data
    const response = await fetch(PR_URL);
    if (!response.ok) throw new Error(`GitHub API Error: ${response.status}`);
    const pr = await response.json();

    const currentSha = pr.head.sha;
    const updatedAt = pr.updated_at;
    const title = pr.title;

    let state = {};
    if (fs.existsSync(STATE_FILE)) {
      state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    }

    // Check for changes
    if (state.sha && state.sha !== currentSha) {
      const msg = `🚨 **ISE-MVP PR #2 新提交监控**\n\n检测到代码更新！\n📂 标题: ${title}\n🔨 新提交 SHA: ${currentSha.substring(0, 7)}\nCc: @r2_d2_star\n🔗 https://github.com/justDance-everybody/ise-mvp/pull/2`;
      
      // Send notification
      console.log('Update detected, sending notification...');
      execSync(`clawdbot message send --to ${TELEGRAM_USER_ID} --message "${msg}"`);
    } else if (!state.sha) {
      console.log('Initializing state...');
    } else {
      console.log('No new commits.');
    }

    // Save new state
    fs.writeFileSync(STATE_FILE, JSON.stringify({ sha: currentSha, updatedAt }, null, 2));

  } catch (error) {
    console.error('Monitor failed:', error.message);
  }
}

checkPR();
