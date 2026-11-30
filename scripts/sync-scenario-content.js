// Copies the scenario briefing content to the API server so the tutor prompt
// uses the same role / setting / missions the learner sees in the app.
// Run after editing constants/scenarioContent.json:  node scripts/sync-scenario-content.js
const fs = require('fs');
const path = require('path');

const src = path.join(__dirname, '..', 'constants', 'scenarioContent.json');
const dest = path.join(__dirname, '..', 'api-server', 'data', 'scenarioContent.json');
const data = JSON.parse(fs.readFileSync(src, 'utf8'));
const slim = Object.fromEntries(
  Object.entries(data).map(([id, c]) => [id, { role: c.role, roleEn: c.roleEn, setting: c.setting, missions: c.missions }]),
);
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.writeFileSync(dest, JSON.stringify(slim, null, 2) + '\n');
console.log(`Synced ${Object.keys(slim).length} scenarios → ${path.relative(process.cwd(), dest)}`);
