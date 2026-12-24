// next/font/local registers Plus Jakarta Sans under generated names, so CSS
// that asks for 'Plus Jakarta Sans' by name falls back to a system font (the
// homepage did until 5.60.83). It must use var(--font-jakarta).
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

assert.match(read('app/layout.jsx'), /'--font-jakarta': plusJakartaSansFamily/, 'layout.jsx defines --font-jakarta');
assert.match(read('tailwind.config.js'), /sans: \['var\(--font-jakarta\)'/, 'font-sans uses --font-jakarta');

for (const dir of ['app', 'components']) {
  for (const file of fs.readdirSync(path.join(root, dir), { recursive: true })) {
    if (!/\.(css|jsx?)$/.test(file)) continue;
    // 'Plus Jakarta Sans Fallback' is a real @font-face in app/globals.css.
    const named = read(path.join(dir, file)).match(/font-?family:[^;\n]*Plus Jakarta Sans(?! Fallback)/i);
    assert.ok(!named, `${dir}/${file} names the font: use var(--font-jakarta)`);
  }
}

console.log('brandFont: ok');
