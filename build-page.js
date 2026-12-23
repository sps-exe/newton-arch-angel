// Joins the page, style and code into one file, so a browser can never mix an old file with a new one.
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const read = (file) => readFileSync(file, 'utf8').replaceAll('\r\n', '\n');

function swap(text, from, to) {
  if (text.split(from).length !== 2)
    throw new Error(`Expected one place in the page with: ${from}`);
  return text.replace(from, () => to);
}

const script = ['core/ranking', 'core/sample', 'web/saved', 'web/page']
  .map((file) => read(`dist/parts/${file}.js`))
  .join('\n')
  .replace(/^import [^;]*;\n/gm, '')
  .replace(/^export /gm, '');
if (/<\/script|^(import|export)\b/im.test(script)) {
  throw new Error('The script cannot be placed inside the page.');
}

let page = read('public/index.html');
page = swap(
  page,
  '<link rel="stylesheet" href="style.css" />',
  `<style>\n${read('public/style.css')}</style>`
);
page = swap(
  page,
  '<script type="module" src="page.js"></script>',
  `<script type="module">\n${script}</script>`
);

rmSync('dist/page', { recursive: true, force: true });
cpSync('public', 'dist/page', { recursive: true });
rmSync('dist/page/style.css');
writeFileSync('dist/page/index.html', page);
