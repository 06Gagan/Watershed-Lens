const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {assemble, check} = require('../scripts/ui.cjs');

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lens-ui-'));
  t.after(() => fs.rmSync(root, {recursive:true, force:true}));
  const write = (name, text) => fs.writeFileSync(path.join(root, name), text);
  write('shell.html', '<script>\n{{a.js}}\n{{b.js}}\n</script>\n');
  write('a.js', 'const height = 9;\r\n');
  write('b.js', 'const drop = height - 5;\n');
  return {root, write};
}

test('assemble in shell order and normalize Windows line endings', t => {
  const {root} = fixture(t);
  assert.equal(assemble(root), '<script>\nconst height = 9;\nconst drop = height - 5;\n</script>\n');
});

test('detect missing, repeated and unused components', t => {
  const {root, write} = fixture(t);
  write('shell.html', '{{missing.js}}\n');
  assert.throws(() => assemble(root), /Missing or repeated UI source: missing.js/);
  write('shell.html', '{{a.js}}\n{{a.js}}\n');
  assert.throws(() => assemble(root), /Missing or repeated UI source: a.js/);
  write('shell.html', '{{a.js}}\n');
  assert.throws(() => assemble(root), /Unused UI source: b.js/);
});

test('reject broken fragments and declarations that clash only when combined', t => {
  const {root, write} = fixture(t);
  write('b.js', 'const drop = ;\n');
  assert.throws(() => assemble(root), SyntaxError);
  write('b.js', 'const height = 5;\n');
  assert.throws(() => assemble(root), /already been declared/);
});

test('the offline page includes the original code license once', () => {
  const license = fs.readFileSync(path.resolve(__dirname,'../LICENSE'),'utf8').replace(/\r\n/g,'\n').trim();
  assert.match(license, /^MIT License\n\nCopyright \(c\) 2026 06Gagan/);
  assert.equal(assemble().split(license).length, 2);
});

test('stale page fails verification without being repaired', t => {
  const {root, write} = fixture(t);
  const page = path.join(root, 'index.html');
  write('index.html', 'old lesson');
  assert.throws(() => check(page), /index.html is out of date/);
  assert.equal(fs.readFileSync(page, 'utf8'), 'old lesson');
  write('index.html', assemble().replace(/\n/g, '\r\n'));
  check(page);
});

test('nested lesson panels render once and cycles fail before delivery', t => {
  const {root,write}=fixture(t);
  write('shell.html','{{lesson.html}}\n<script>\n{{a.js}}\n{{b.js}}\n</script>\n');
  write('lesson.html','<section>\n{{practice.html}}\n</section>\n');
  write('practice.html','<button>Practice</button>\n');
  assert.ok(assemble(root).startsWith('<section>\n<button>Practice</button>\n</section>'));
  write('practice.html','{{lesson.html}}\n');
  assert.throws(()=>assemble(root),/Missing or repeated UI source: lesson.html/);
});
