const assert = require('node:assert/strict');
const { parse, compare } = require('./library.js');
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
  const { pages: neteasePages, readLibrary, likeSong } = require('./netease.js');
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
  await assert.rejects(() => likeSong('invalid'));
}
testQQ().catch(error => { console.error(error); process.exitCode = 1; });
