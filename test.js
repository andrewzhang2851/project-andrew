const assert = require('node:assert/strict');
const { parse, compare, playlistId, toCSV } = require('./library.js');
assert.deepEqual(parse(toCSV([{type:'song', title:'A, B', artist:'Artist', album:''}])),
  [{type:'song', title:'A, B', artist:'Artist', album:''}]);
assert.equal(playlistId('123', 'qq'), '123');
assert.equal(playlistId('https://y.qq.com/n/ryqq/playlist/123', 'qq'), '123');
assert.equal(playlistId('https://music.163.com/#/playlist?id=456', 'ne'), '456');
assert.throws(() => playlistId('https://music.163.com/#/playlist?id=456', 'qq'));
const qq = parse('type,title,artist,album\r\nsong,"Hello, World",Artist,A\r\nalbum,Album,Artist,');
const ne = parse(JSON.stringify([
  { type: 'song', title: 'hello, world', artist: 'artist' },
  { type: 'song', title: 'Other (Live)', artist: 'Artist' }
]));
assert.deepEqual(compare(qq, ne).map(r => r.status), ['common', 'qq', 'ne']);
assert.equal(parse('type,title,artist\nsong,One,A\nsong,one,a').length, 1);
assert.equal(parse('[]').length, 0);
assert.throws(() => parse('type,title,artist\nsong,,A'));
assert.throws(() => parse('type,title,artist\nsong,"broken,A'));
console.log('All tests passed');

async function testQQ() {
  const { readQQPlaylist } = require('./server.js');
  const pages = [];
  const songs = await readQQPlaylist('123', 'test', async (url, options) => {
    const body = JSON.parse(options.body);
    pages.push(body.params.page);
    return { ok: true, json: async () => ({
      trackList: [{ songName: 'Song ' + body.params.page, singerName: 'Artist' }],
      hasMore: body.params.page === 0
    }) };
  });
  assert.deepEqual(pages, [0, 1]);
  assert.equal(songs.length, 2);
  await assert.rejects(() => readQQPlaylist('invalid', 'test'));
  await assert.rejects(() => readQQPlaylist('123', ''));
  const { pages: neteasePages, readLibrary, readPlaylist, likeSong } = require('./netease.js');
  const offsets = [];
  const results = await neteasePages(async offset => {
    offsets.push(offset);
    return offset === 0 ? [{ id: 'a' }] : offset === 30 ? [{ id: 'b' }] : [];
  });
  assert.deepEqual(offsets, [0, 30, 60]);
  assert.equal(results.length, 2);
  const library = await readLibrary(async args => {
    if (args[0] === 'user') return { id: 'favorite' };
    if (args[0] === 'playlist') return args.at(-1) === '0'
      ? [{ id: 's', name: 'Song', artists: [{ name: 'Artist' }] }] : [];
    return { records: [] };
  });
  assert.equal(library[0].title, 'Song');
  const playlist = await readPlaylist('456', async args => args.at(-1) === '0'
    ? [{ id: 'track', name: 'Example', artists: [{ name: 'Artist' }] }] : []);
  assert.equal(playlist[0].title, 'Example');
  await assert.rejects(() => readPlaylist('invalid'));
  await assert.rejects(() => likeSong('invalid'));
}
async function testWebModes() {
  const { createServer } = require('./server.js');
  for (const mode of ['hosted', 'local']) {
    const server = createServer({ mode });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const base = 'http://127.0.0.1:' + server.address().port;
    try {
      const page = await fetch(base);
      assert.equal(page.status, 200);
      assert.match(await page.text(), /音乐收藏搬家/);
      const capabilities = await (await fetch(base + '/api/capabilities')).json();
      assert.equal(capabilities.mode, mode);
      assert.equal(capabilities.netease, mode === 'local');
      if (mode === 'hosted') {
        const response = await fetch(base + '/api/netease-library', { method: 'POST' });
        assert.equal(response.status, 404);
      }
    } finally {
      await new Promise(resolve => server.close(resolve));
    }
  }
}

testQQ().then(testWebModes).then(() => console.log('Web mode tests passed'))
  .catch(error => { console.error(error); process.exitCode = 1; });
