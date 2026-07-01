/**
 * Copies colored tech-stack SVG logos into src/assets/tech-icons/.
 * Prefers Devicon (multi-color brand logos); falls back to Simple Icons with brand fill.
 * Run: node scripts/copy-tech-icons.js
 */
const fs = require('fs');
const https = require('https');
const path = require('path');

/** slug -> { devicon?: 'folder/file.svg', simple?: slug, color?: 'RRGGBB', legacy?: slug } */
const ICON_SOURCES = {
  angular: { devicon: 'angular/angular-original.svg' },
  typescript: { devicon: 'typescript/typescript-original.svg' },
  ionic: { devicon: 'ionic/ionic-original.svg' },
  capacitor: { devicon: 'capacitor/capacitor-original.svg' },
  reactivex: { devicon: 'rxjs/rxjs-original.svg' },
  sass: { devicon: 'sass/sass-original.svg' },
  nodedotjs: { devicon: 'nodejs/nodejs-original.svg' },
  express: { devicon: 'express/express-original.svg' },
  firebase: { devicon: 'firebase/firebase-original.svg' },
  gmail: { devicon: 'google/google-original.svg' },
  twilio: { devicon: 'twilio/twilio-original.svg' },
  leaflet: { simple: 'leaflet', color: '199900' },
  openstreetmap: { simple: 'openstreetmap', color: '7EBC6F' },
  googlechrome: { devicon: 'chrome/chrome-original.svg' },
  microsoftexcel: { legacy: 'microsoftexcel', color: '217346' },
  microsoftword: { legacy: 'microsoftword', color: '2B579A' },
  eslint: { devicon: 'eslint/eslint-original.svg' },
  jasmine: { devicon: 'jasmine/jasmine-original.svg' },
  git: { devicon: 'git/git-original.svg' },
};

const root = path.join(__dirname, '..');
const deviconDir = path.join(root, 'node_modules', 'devicon', 'icons');
const simpleIconsDir = path.join(root, 'node_modules', 'simple-icons', 'icons');
const simpleIconsDataPath = path.join(root, 'node_modules', 'simple-icons', 'data', 'simple-icons.json');
const targetDir = path.join(root, 'src', 'assets', 'tech-icons');

function downloadLegacyIcon(slug) {
  return new Promise((resolve, reject) => {
    const url = `https://cdn.jsdelivr.net/npm/simple-icons@11.14.0/icons/${slug}.svg`;
    https
      .get(url, (response) => {
        if (response.statusCode !== 200) {
          reject(new Error(`${slug}: HTTP ${response.statusCode}`));
          return;
        }
        const chunks = [];
        response.on('data', (chunk) => chunks.push(chunk));
        response.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
      })
      .on('error', reject);
  });
}

function getSimpleIconHex(slug) {
  if (!fs.existsSync(simpleIconsDataPath)) {
    return null;
  }
  const data = JSON.parse(fs.readFileSync(simpleIconsDataPath, 'utf8'));
  const entry = data.find((item) => item.slug === slug);
  return entry?.hex ?? null;
}

function applyBrandColor(svg, hex) {
  if (!hex || /fill="/i.test(svg)) {
    return svg;
  }
  return svg.replace(/<path /gi, `<path fill="#${hex}" `);
}

async function resolveIcon(slug, config) {
  if (config.devicon) {
    const source = path.join(deviconDir, config.devicon);
    if (!fs.existsSync(source)) {
      throw new Error(`Devicon missing: ${config.devicon}`);
    }
    return fs.readFileSync(source, 'utf8');
  }

  if (config.legacy) {
    let svg = await downloadLegacyIcon(config.legacy);
    return applyBrandColor(svg, config.color);
  }

  if (config.simple) {
    const source = path.join(simpleIconsDir, `${config.simple}.svg`);
    if (!fs.existsSync(source)) {
      throw new Error(`Simple Icon missing: ${config.simple}`);
    }
    const svg = fs.readFileSync(source, 'utf8');
    const hex = config.color ?? getSimpleIconHex(config.simple);
    return applyBrandColor(svg, hex);
  }

  throw new Error(`No source configured for ${slug}`);
}

async function main() {
  if (!fs.existsSync(deviconDir)) {
    console.error('devicon not installed. Run: npm install devicon --save-dev');
    process.exit(1);
  }

  fs.mkdirSync(targetDir, { recursive: true });

  let copied = 0;
  const missing = [];

  for (const [slug, config] of Object.entries(ICON_SOURCES)) {
    const target = path.join(targetDir, `${slug}.svg`);
    try {
      const svg = await resolveIcon(slug, config);
      fs.writeFileSync(target, svg);
      copied++;
    } catch (error) {
      missing.push(`${slug} (${error.message})`);
    }
  }

  console.log(`Copied ${copied} colored tech icons to src/assets/tech-icons/`);
  if (missing.length) {
    console.warn('Missing icons:', missing.join(', '));
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
