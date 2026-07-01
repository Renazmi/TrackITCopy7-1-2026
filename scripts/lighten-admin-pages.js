const fs = require('fs');
const path = require('path');

const pagesDir = path.join(__dirname, '../src/app/pages');

const pageConfigs = [
  { file: 'dashboard/dashboard.page.scss', marker: '.dashboard-main', className: 'admin-dashboard' },
  { file: 'officers/officers.page.scss', marker: '.officers-main', className: 'admin-officers' },
  { file: 'events/events.page.scss', marker: '.page-main', className: 'admin-events' },
  { file: 'attendance/attendance.page.scss', marker: '.page-main', className: 'admin-attendance' },
  { file: 'ranking/ranking.page.scss', marker: '.ranking-main', className: 'admin-ranking' },
  { file: 'reports/reports.page.scss', marker: '.page-main', className: 'admin-reports' },
  { file: 'settings/settings.page.scss', marker: '.page-main', className: 'admin-settings' },
  { file: 'message/message.page.scss', marker: '.page-main', className: 'admin-message' },
];

function lightenContent(content) {
  let c = content;

  const replacements = [
    [/--background:\s*radial-gradient[^;]+;/g, '--background: var(--ti-bg);'],
    [/color:\s*rgba\(255,\s*255,\s*255,\s*0\.95\)/g, 'color: var(--ti-text)'],
    [/color:\s*rgba\(255,\s*255,\s*255,\s*0\.92\)/g, 'color: var(--ti-text)'],
    [/color:\s*rgba\(255,\s*255,\s*255,\s*0\.9\)/g, 'color: var(--ti-text)'],
    [/color:\s*rgba\(255,\s*255,\s*255,\s*0\.88\)/g, 'color: var(--ti-text)'],
    [/color:\s*rgba\(255,\s*255,\s*255,\s*0\.85\)/g, 'color: var(--ti-text)'],
    [/color:\s*rgba\(255,\s*255,\s*255,\s*0\.8\)/g, 'color: var(--ti-text-secondary)'],
    [/color:\s*rgba\(255,\s*255,\s*255,\s*0\.75\)/g, 'color: var(--ti-text-secondary)'],
    [/color:\s*rgba\(255,\s*255,\s*255,\s*0\.7\)/g, 'color: var(--ti-text-secondary)'],
    [/color:\s*rgba\(255,\s*255,\s*255,\s*0\.65\)/g, 'color: var(--ti-text-secondary)'],
    [/color:\s*rgba\(255,\s*255,\s*255,\s*0\.6\)/g, 'color: var(--ti-text-muted)'],
    [/color:\s*rgba\(255,\s*255,\s*255,\s*0\.55\)/g, 'color: var(--ti-text-muted)'],
    [/color:\s*rgba\(255,\s*255,\s*255,\s*0\.5\)/g, 'color: var(--ti-text-muted)'],
    [/color:\s*rgba\(255,\s*255,\s*255,\s*0\.45\)/g, 'color: var(--ti-text-muted)'],
    [/color:\s*rgba\(255,\s*255,\s*255,\s*0\.4\)/g, 'color: var(--ti-text-muted)'],
    [/color:\s*#ffffff(?![^;]*background)/g, 'color: var(--ti-text)'],
    [/color:\s*#fff(?![a-f0-9])/g, 'color: var(--ti-text)'],
    [/background:\s*linear-gradient\(180deg,\s*rgba\(20,\s*20,\s*30[^)]+\)/g, 'background: var(--ti-surface)'],
    [/background:\s*linear-gradient\(180deg,\s*rgba\(18,\s*18,\s*28[^)]+\)/g, 'background: var(--ti-surface)'],
    [/background:\s*rgba\(10,\s*10,\s*16,\s*0\.88\)/g, 'background: var(--ti-surface)'],
    [/background:\s*rgba\(0,\s*0,\s*0,\s*0\.35\)/g, 'background: var(--ti-bg-subtle)'],
    [/background:\s*rgba\(0,\s*0,\s*0,\s*0\.3\)/g, 'background: var(--ti-bg-subtle)'],
    [/background:\s*rgba\(0,\s*0,\s*0,\s*0\.25\)/g, 'background: var(--ti-bg-subtle)'],
    [/background:\s*rgba\(0,\s*0,\s*0,\s*0\.2\)/g, 'background: var(--ti-bg-subtle)'],
    [/background:\s*rgba\(0,\s*0,\s*0,\s*0\.4\)/g, 'background: var(--ti-bg-subtle)'],
    [/background:\s*rgba\(255,\s*255,\s*255,\s*0\.02\)/g, 'background: var(--ti-bg-subtle)'],
    [/background:\s*rgba\(255,\s*255,\s*255,\s*0\.03\)/g, 'background: var(--ti-bg-subtle)'],
    [/background:\s*rgba\(255,\s*255,\s*255,\s*0\.04\)/g, 'background: var(--ti-bg-subtle)'],
    [/background:\s*rgba\(255,\s*255,\s*255,\s*0\.05\)/g, 'background: var(--ti-bg-subtle)'],
    [/background:\s*rgba\(255,\s*255,\s*255,\s*0\.06\)/g, 'background: var(--ti-bg-subtle)'],
    [/background:\s*rgba\(255,\s*255,\s*255,\s*0\.08\)/g, 'background: var(--ti-bg-subtle)'],
    [/background:\s*rgba\(255,\s*255,\s*255,\s*0\.1\)/g, 'background: var(--ti-bg-subtle)'],
    [/background:\s*rgba\(255,\s*255,\s*255,\s*0\.12\)/g, 'background: var(--ti-bg-subtle)'],
    [/border:\s*1px solid rgba\(255,\s*255,\s*255,\s*0\.06\)/g, 'border: 1px solid var(--ti-border)'],
    [/border:\s*1px solid rgba\(255,\s*255,\s*255,\s*0\.08\)/g, 'border: 1px solid var(--ti-border)'],
    [/border:\s*1px solid rgba\(255,\s*255,\s*255,\s*0\.1\)/g, 'border: 1px solid var(--ti-border)'],
    [/border:\s*1px solid rgba\(255,\s*255,\s*255,\s*0\.12\)/g, 'border: 1px solid var(--ti-border)'],
    [/border:\s*1px solid rgba\(255,\s*255,\s*255,\s*0\.15\)/g, 'border: 1px solid var(--ti-border)'],
    [/border:\s*1px solid rgba\(255,\s*255,\s*255,\s*0\.2\)/g, 'border: 1px solid var(--ti-border)'],
    [/border-bottom:\s*1px solid rgba\(255,\s*255,\s*255,\s*0\.06\)/g, 'border-bottom: 1px solid var(--ti-border)'],
    [/border-bottom:\s*1px solid rgba\(255,\s*255,\s*255,\s*0\.08\)/g, 'border-bottom: 1px solid var(--ti-border)'],
    [/border-bottom:\s*1px solid rgba\(255,\s*255,\s*255,\s*0\.12\)/g, 'border-bottom: 1px solid var(--ti-border)'],
    [/border-top:\s*1px solid rgba\(255,\s*255,\s*255,\s*0\.06\)/g, 'border-top: 1px solid var(--ti-border)'],
    [/border-top:\s*1px solid rgba\(255,\s*255,\s*255,\s*0\.08\)/g, 'border-top: 1px solid var(--ti-border)'],
    [/box-shadow:\s*0 10px 26px rgba\(0,\s*0,\s*0,\s*0\.5\)/g, 'box-shadow: var(--ti-shadow-md)'],
    [/box-shadow:\s*0 10px 28px rgba\(0,\s*0,\s*0,\s*0\.5\)[^;]*/g, 'box-shadow: var(--ti-shadow-md)'],
    [/box-shadow:\s*0 8px 32px rgba\(0,\s*0,\s*0,\s*0\.8\)[^;]*/g, 'box-shadow: var(--ti-shadow-lg)'],
    [/\.header-icon\s*\{[^}]*color:\s*rgba\(255,\s*215,\s*0,\s*0\.9\)/g, (m) => m.replace(/color:\s*rgba\(255,\s*215,\s*0,\s*0\.9\)/, 'color: var(--ti-red)')],
    [/background:\s*radial-gradient\(circle at top left,\s*rgba\(255,\s*255,\s*255,\s*0\.06\),\s*rgba\(12,\s*12,\s*18,\s*0\.92\)\)/g, 'background: var(--ti-surface)'],
  ];

  for (const [pattern, replacement] of replacements) {
    c = c.replace(pattern, replacement);
  }

  // Restore white text on primary/colored action buttons
  const buttonWhitePatterns = [
    /(&--confirm|&--save|&--delete|&--submit|btn-publish|add-officer-btn|btn-gradient|btn-pill|card-action--qr|logout-btn--confirm|remove-section-btn--confirm)([^{]*\{[^}]*?)color:\s*var\(--ti-text\)/g,
  ];

  // Fix primary buttons that got text color changed
  c = c.replace(
    /(background:\s*(?:linear-gradient[^;]*|var\(--ti-red\)|#e53935|rgba\(229,\s*57,\s*53[^)]*\)|rgba\(34,\s*197,\s*94[^)]*\))[^;]*;\s*[^}]*?)color:\s*var\(--ti-text\)/g,
    '$1color: #fff'
  );

  // Remove duplicate logout modal blocks (handled by shell mixin) - optional, skip for safety

  return c;
}

function stripSharedModals(content) {
  // Remove duplicate logout confirm blocks at end - shell mixin handles these
  return content.replace(
    /\n\s*\/\*\s*Logout Confirmation Modal[\s\S]*?@keyframes slideUp[\s\S]*?\}\s*\}/g,
    ''
  ).replace(
    /\n\s*\.logout-confirm-overlay[\s\S]*?@keyframes slideUp[\s\S]*?\}\s*\}/g,
    ''
  );
}

for (const config of pageConfigs) {
  const filePath = path.join(pagesDir, config.file);
  if (!fs.existsSync(filePath)) {
    console.warn('Skip missing:', config.file);
    continue;
  }

  const original = fs.readFileSync(filePath, 'utf8');
  const markerIndex = original.indexOf(config.marker);
  if (markerIndex === -1) {
    console.warn('Marker not found in', config.file);
    continue;
  }

  let uniqueContent = original.slice(markerIndex);
  uniqueContent = lightenContent(uniqueContent);
  uniqueContent = stripSharedModals(uniqueContent);

  const output = `@use '../../styles/admin-light-shell' as shell;

.admin-login-page.${config.className} {
  @include shell.page-shell();

${uniqueContent}
}
`;

  fs.writeFileSync(filePath, output, 'utf8');
  console.log('Transformed:', config.file);
}

console.log('Done.');
