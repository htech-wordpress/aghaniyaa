const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const distDir = path.resolve(__dirname, '../dist');
const outZip = path.resolve(__dirname, '../hostinger-public_html.zip');
const htaccessPath = path.join(distDir, '.htaccess');

if (!fs.existsSync(distDir)) {
  console.error('dist/ directory not found. Run npm run build first.');
  process.exit(1);
}

if (!fs.existsSync(htaccessPath)) {
  console.error('dist/.htaccess is missing. Ensure public/.htaccess exists before building.');
  process.exit(1);
}

if (fs.existsSync(outZip)) {
  fs.unlinkSync(outZip);
}

try {
  execFileSync('zip', ['-r', '-q', outZip, '.'], { cwd: distDir, stdio: 'inherit' });
  const sizeMb = (fs.statSync(outZip).size / (1024 * 1024)).toFixed(2);
  console.log(`Created Hostinger deployment bundle: hostinger-public_html.zip (${sizeMb} MB)`);
  console.log('Upload and extract the contents of hostinger-public_html.zip directly inside public_html/ on Hostinger.');
} catch (err) {
  console.error('Failed to create Hostinger zip bundle:', err instanceof Error ? err.message : err);
  console.log('You can still upload all files inside aghaniya-user/dist/ (including .htaccess) directly to public_html/.');
  process.exit(1);
}
