// Builds dist/Countdown-win32-x64.zip: a folder with Countdown.exe that runs without installing anything.
const { packager } = require('@electron/packager');
const { execFileSync } = require('child_process');
const path = require('path');
const fs = require('fs');

(async () => {
  const out = path.join(__dirname, 'dist');
  fs.rmSync(out, { recursive: true, force: true });
  const [dir] = await packager({
    dir: __dirname, out, name: 'Countdown', platform: 'win32', arch: 'x64', overwrite: true, prune: true, asar: true,
    ignore: [/^\/dist/, /^\/node_modules/, /^\/src\/selftest\.js$/, /^\/\.gitignore$/, /^\/node_modules\/\.cache/, /^\/\.selftest/, /^\/assets\/make_icon\.py$/, /^\/package\.js$/, /\.test\.js$/, /^\/README/],
  });
  fs.copyFileSync(path.join(__dirname, 'README-windows.txt'), path.join(dir, 'README.txt'));
  const zip = path.join(out, 'Countdown-win32-x64.zip');
  execFileSync('zip', ['-r', '-q', '-y', zip, path.basename(dir)], { cwd: out });
  console.log('Built', zip, (fs.statSync(zip).size / 1048576).toFixed(1) + ' MB');
})();
