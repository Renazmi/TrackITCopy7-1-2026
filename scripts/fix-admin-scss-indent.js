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

const extraReplacements = [
  [/color:\s*rgba\(255,\s*255,\s*255,\s*0\.72\)/g, 'color: var(--ti-text-secondary)'],
  [/color:\s*rgba\(255,\s*255,\s*255,\s*0\.95\)/g, 'color: #fff'],
  [/box-shadow:\s*0 10px 28px rgba\(0,\s*0,\s*0,\s*0\.6\)[^;]*/g, 'box-shadow: var(--ti-shadow-md)'],
  [/ion-icon\s*\{\s*font-size:\s*1\.5rem;\s*color:\s*var\(--ti-text\)/g, 'ion-icon { font-size: 1.5rem; color: #fff'],
];

for (const file of files) {
  const filePath = path.join(pagesDir, file);
  let content = fs.readFileSync(filePath, 'utf8');

  const match = content.match(/^(@use[\s\S]*?@include shell\.page-shell\(\);\s*\n)([\s\S]*)(\n\}\s*)$/);
  if (!match) {
    console.warn('Pattern not matched:', file);
    continue;
  }

  let body = match[2];
  for (const [pattern, replacement] of extraReplacements) {
    body = body.replace(pattern, replacement);
  }

  const indentedBody = body
    .split('\n')
    .map((line) => (line.length ? '  ' + line : line))
    .join('\n');

  content = match[1] + indentedBody + match[3];
  fs.writeFileSync(filePath, content, 'utf8');
  console.log('Fixed indent:', file);
}

console.log('Done.');
