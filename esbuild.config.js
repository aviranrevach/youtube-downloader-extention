const esbuild = require('esbuild');
const fs = require('fs');
const isWatch = process.argv.includes('--watch');

// Always copy CSS on startup (watch mode included)
fs.mkdirSync('extension/dist/content', { recursive: true });
fs.copyFileSync('extension/src/content/panel.css', 'extension/dist/content/panel.css');

const common = {
  bundle: true,
  minify: false,
  sourcemap: true,
  target: ['chrome120'],
  logLevel: 'info',
};

const builds = [
  {
    ...common,
    entryPoints: ['extension/src/background/service-worker.ts'],
    outfile: 'extension/dist/background/service-worker.js',
    format: 'esm',
  },
  {
    ...common,
    entryPoints: ['extension/src/content/index.ts'],
    outfile: 'extension/dist/content/index.js',
    format: 'iife',
  },
  {
    ...common,
    entryPoints: ['extension/src/popup/popup.ts'],
    outfile: 'extension/dist/popup/popup.js',
    format: 'iife',
  },
];

if (isWatch) {
  Promise.all(builds.map(b => esbuild.context(b).then(ctx => ctx.watch())))
    .catch((err) => { console.error(err); process.exit(1); });
} else {
  Promise.all(builds.map(b => esbuild.build(b))).catch(() => process.exit(1));
  // Copy CSS files that esbuild doesn't handle
  fs.mkdirSync('extension/dist/content', { recursive: true });
  fs.copyFileSync('extension/src/content/panel.css', 'extension/dist/content/panel.css');
}
