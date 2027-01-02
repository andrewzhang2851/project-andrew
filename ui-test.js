const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const elements = new Map();
let download;
let exported;
class Element {
  constructor() { this.value = ''; this.files = []; this.children = []; this.events = {}; }
  addEventListener(name, fn) { this.events[name] = fn; }
  replaceChildren(...children) { this.children = children; }
  append(...children) { this.children.push(...children); }
  click() { if (this.download) download = this.download; return this.events.click?.(); }
}
const get = id => {
  if (!elements.has(id)) elements.set(id, new Element());
  return elements.get(id);
};
get('filter').value = 'all';
const document = {
  getElementById: get,
  querySelector: () => ({}),
  createElement: () => new Element(),
  createTextNode: text => text
};
const context = vm.createContext({
  document, location: { protocol: 'https:' }, Blob,
  URL: { createObjectURL: blob => { exported = blob; return 'blob:test'; }, revokeObjectURL() {} },
  setTimeout: fn => fn()
});
for (const file of ['library.js', 'app.js']) {
  vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: file });
}
async function test() {
  get('qq-id').value = '9579916927';
  await get('qq-load').click();
  assert.match(get('qq-status').textContent, /没有连接 QQ 歌单服务/);
  get('qq-text').value = 'type,title,artist,album\nsong,Alpha,Artist,\nsong,Beta,Artist,';
  await get('qq-load').click();
  assert.equal(get('rows').children.length, 0);
  assert.equal(get('export-ne').disabled, true);
  get('ne-text').value = '[{"type":"song","title":"alpha","artist":"artist"}]';
  await get('ne-load').click();
  assert.equal(get('common').textContent, 1);
  assert.equal(get('qq-only').textContent, 1);
  assert.equal(get('rows').children[1].children[5].children[0].textContent, '在网易云搜索');
  get('export-format').value = 'json';
  await get('export-ne').click();
  assert.equal(download, 'ne-待收藏.json');
  assert.equal(JSON.parse(await exported.text())[0].title, 'Beta');
  get('ne-text').value = 'invalid';
  await get('ne-load').click();
  assert.match(get('ne-status').textContent, /读取失败/);
  assert.equal(get('common').textContent, 1);
  get('filter').value = 'qq';
  get('filter').events.change();
  assert.equal(get('rows').children.length, 1);
  console.log('UI flow tests passed');
}
test().catch(error => { console.error(error); process.exitCode = 1; });
