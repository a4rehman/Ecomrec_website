const fs = require('fs');
const file = 'node_modules/next/dist/compiled/@next/font/dist/google/loader.js';
let content = fs.readFileSync(file, 'utf8');
content = content.replace(
  'const ext = /\\.(woff|woff2|eot|ttf|otf)$/.exec(googleFontFileUrl)[1];',
  'console.log("[DEBUG FONT URL]", googleFontFileUrl); const match = /\\.(woff|woff2|eot|ttf|otf)($|\\?)/.exec(googleFontFileUrl); const ext = match ? match[1] : "woff2";'
);
fs.writeFileSync(file, content);
console.log('Patched loader.js safely');
