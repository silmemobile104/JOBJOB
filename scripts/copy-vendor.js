const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const VENDOR_DIR = path.join(ROOT, 'public', 'vendor');

const FILES_TO_COPY = [
  {
    src: path.join(ROOT, 'node_modules', 'chart.js', 'dist', 'chart.umd.js'),
    dest: path.join(VENDOR_DIR, 'chart.umd.js')
  },
  {
    src: path.join(ROOT, 'node_modules', 'lucide', 'dist', 'umd', 'lucide.min.js'),
    dest: path.join(VENDOR_DIR, 'lucide.min.js')
  }
];

fs.mkdirSync(VENDOR_DIR, { recursive: true });

for (const { src, dest } of FILES_TO_COPY) {
  if (!fs.existsSync(src)) {
    throw new Error(`Missing vendor file: ${src}. Run npm install first.`);
  }
  fs.copyFileSync(src, dest);
}

console.log('[JOBJOB Build] Copied Chart.js and Lucide bundles to public/vendor/.');
