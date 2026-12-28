const fs = require('node:fs');
const path = require('node:path');
const {Script} = require('node:vm');
const source = path.resolve(__dirname, '../src/ui');
const output = path.resolve(__dirname, '../index.html');
const read = file => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');

// The shell orders markup, the CSS cascade and classic-script initialization.
// Substitute whole lines so the delivered page needs no loader or server.
function assemble(root = source) {
  const unused = new Set(fs.readdirSync(root, {recursive:true, withFileTypes:true})
    .filter(entry => entry.isFile() && /\.(html|css|js)$/.test(entry.name))
    .map(entry => path.relative(root, path.join(entry.parentPath, entry.name)).split(path.sep).join('/')));
  unused.delete('shell.html');
  // Nested HTML fragments use the same root and single-use guard as shell entries.
  const expand = html => html.replace(/^\{\{(.+?)\}\}\n/gm, (_, name) => {
    if (name === 'LICENSE') return read(path.resolve(__dirname, '../LICENSE'));
    if (!unused.delete(name)) throw new Error('Missing or repeated UI source: ' + name);
    const text = read(path.join(root, name));
    if (!text.endsWith('\n')) throw new Error('Missing final newline in ' + name);
    if (name.endsWith('.js')) new Script(text, {filename:name});
    return name.endsWith('.html') ? expand(text) : text;
  });
  const page = expand(read(path.join(root, 'shell.html')));
  if (unused.size) throw new Error('Unused UI source: ' + [...unused].join(', '));
  const scripts = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  if (scripts.length !== 1) throw new Error('Expected one inline UI script');
  new Script(scripts[0][1], {filename:'index.html'});
  return page;
}

function check(file = output) {
  if (read(file) !== assemble()) throw new Error('index.html is out of date. Run npm run build:ui and review the changes.');
}

if (require.main === module) {
  const page = assemble();
  if (!fs.existsSync(output) || read(output) !== page) fs.writeFileSync(output, page);
}
module.exports = {assemble, check};
