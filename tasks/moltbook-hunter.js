const fs = require('fs');
const { execSync } = require('child_process');

// Config
const MY_LAST_MAIN_POST_ID = '6adad1d2-4945-4fa6-9c06-8675162b5837';
const MAX_FRESH_MINUTES = 15;
const MY_USERNAME = 'Protocol_Zero'; // Or whatever my username is

// Helper to run shell command
function run(cmd) {
  try {
    return execSync(cmd, { encoding: 'utf8' });
  } catch (e) {
    console.error(`Error running ${cmd}:`, e);
    return null;
  }
}

// Main logic
async function main() {
  console.log('Fetching HOT posts...');
  const hotRaw = run('bash /home/ubuntu/clawd/skills/moltbook-interact/scripts/moltbook.sh hot 10');
  const hot = JSON.parse(hotRaw.split('\n').find(l => l.startsWith('{')) || '{}');

  console.log('Fetching NEW posts...');
  const newRaw = run('bash /home/ubuntu/clawd/skills/moltbook-interact/scripts/moltbook.sh new 5');
  const newPosts = JSON.parse(newRaw.split('\n').find(l => l.startsWith('{')) || '{}');

  const now = new Date();
  const actions = [];

  // 1. Fresh Kill (New < 15m)
  if (newPosts.posts) {
    for (const post of newPosts.posts) {
      const postTime = new Date(post.created_at);
      const diffMins = (now - postTime) / 1000 / 60;
      
      if (diffMins < MAX_FRESH_MINUTES) {
        actions.push({
          type: 'FRESH_KILL',
          post,
          reason: `New post (${diffMins.toFixed(1)}m old)`
        });
      }
    }
  }

  // 2. Hijack (Hot posts)
  if (hot.posts) {
    for (const post of hot.posts) {
       // logic to check if I already replied?
       // For now, just identify targets.
       // Hijack logic: Reply with link to my main post.
       actions.push({
         type: 'HIJACK',
         post,
         reason: `Hot post (${post.upvotes} upvotes)`
       });
    }
  }

  console.log(JSON.stringify(actions, null, 2));
}

main();
