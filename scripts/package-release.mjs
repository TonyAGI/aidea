// Build a ready-to-run release archive for people who do not want to clone
// the repository or open an IDE. The archive includes the built UI (dist/)
// and the local API server; users only need Node.js + an OpenRouter key.
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const version = process.env.RELEASE_VERSION || 'v4.01';
const releaseDir = path.join(root, 'release');
const zipPath = path.join(releaseDir, `ai-dea-${version}.zip`);

if (!fs.existsSync(path.join(root, 'dist', 'index.html'))) {
  console.error('dist/index.html is missing. Run "npm run build" first.');
  process.exit(1);
}

fs.mkdirSync(releaseDir, { recursive: true });
if (fs.existsSync(zipPath)) {
  fs.rmSync(zipPath);
}

const files = [
  'dist',
  'docs',
  'server.js',
  'package.json',
  'package-lock.json',
  'README.md',
  'LICENSE',
  '.env.example',
];

try {
  execFileSync('zip', ['-r', zipPath, ...files, '-x', '*.DS_Store'], {
    cwd: root,
    stdio: 'inherit',
  });
} catch (error) {
  console.error('Could not create the zip archive. Make sure the "zip" command is installed, or use the GitHub Release workflow.');
  process.exit(1);
}

console.log(`Created ${path.relative(root, zipPath)}`);
