const fs = require('fs');
const path = require('path');

const pagesDir = path.join(__dirname, '../src/app/pages');

const files = [
  'dashboard/dashboard.page.scss',
  'officers/officers.page.scss',
  'events/events.page.scss',
  'attendance/attendance.page.scss',
  'ranking/ranking.page.scss',
  'reports/reports.page.scss',
  'settings/settings.page.scss',
  'message/message.page.scss',
];

for (const file of files) {
  const filePath = path.join(pagesDir, file);
  let content = fs.readFileSync(filePath, 'utf8');

  content = content.replace(/var\(--ti-surface\),\s*rgba\([^)]+\)\)/g, 'var(--ti-surface)');

  // Remove duplicate closing brace left from original parent wrapper
  content = content.replace(/\r?\n  \}\r?\n\r?\n\}$/, '\n}');

  fs.writeFileSync(filePath, content, 'utf8');
  console.log('Fixed:', file);
}

console.log('Done.');
