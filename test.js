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
