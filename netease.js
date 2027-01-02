const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const fs = require('node:fs/promises');
const path = require('node:path');
const run = promisify(execFile);
async function cli(args) {
  let executable = 'ncm-cli', prefix = [];
  if (process.platform === 'win32') {
    executable = process.execPath;
    for (const dir of (process.env.PATH || '').split(path.delimiter)) {
      const entry = path.join(dir, 'node_modules', '@music163', 'ncm-cli', 'dist', 'index.js');
      try { await fs.access(entry); prefix = [entry]; break; } catch {}
    }
    if (!prefix.length) throw new Error('找不到官方 ncm-cli，请检查全局安装和 PATH');
  }
  const { stdout } = await run(executable, [...prefix, ...args, '--output', 'json'], {
    timeout: 60000, maxBuffer: 16 * 1024 * 1024, windowsHide: true
  });
  let result;
  try { result = JSON.parse(stdout); } catch { throw new Error('网易云工具返回格式异常'); }
  if (result.code !== 200) throw new Error(result.message || '网易云接口请求失败');
  return result.data;
}
function artistNames(item) {
  const artists = item.fullArtists?.length ? item.fullArtists : item.artists || [];
  return artists.map(a => a.name).filter(Boolean).join(' / ');
}
function songEntry(item) {
  return { type: 'song', title: item.name, artist: artistNames(item), album: item.album?.name || '' };
}
async function pages(getPage) {
  const all = [];
  let previous = '';
  for (let offset = 0; offset < 100000; offset += 30) {
    const rows = await getPage(offset);
    if (!Array.isArray(rows)) throw new Error('网易云分页格式异常');
    if (rows.length) {
      const signature = JSON.stringify(rows.map(r => r.id || r.originalId));
      if (signature === previous) throw new Error('网易云分页重复，已停止读取');
      previous = signature;
    }
    all.push(...rows);
    if (!rows.length) return all;
  }
  throw new Error('网易云分页超过限制');
}
async function readLibrary(call = cli) {
  const favorite = await call(['user', 'favorite']);
  if (!favorite?.id) throw new Error('无法获取网易云红心歌单');
  const tracks = await pages(offset => call(['playlist', 'tracks', '--playlistId', favorite.id, '--limit', '30', '--offset', String(offset)]));
  const albums = await pages(async offset => (await call(['album', 'collected', '--limit', '30', '--offset', String(offset)])).records);
  return [
    ...tracks.map(songEntry),
    ...albums.map(a => ({ type: 'album', title: a.name, artist: artistNames(a), album: '' }))
  ].filter(r => r.title && r.artist);
}
async function readPlaylist(id, call = cli) {
  if (!/^\d+$/.test(String(id))) throw new Error('请输入数字歌单 ID');
  const tracks = await pages(offset => call([
    'playlist', 'tracks', '--playlistId', String(id), '--limit', '30', '--offset', String(offset)
  ]));
  return tracks.map(songEntry).filter(row => row.title && row.artist);
}
async function searchSongs(keyword, call = cli) {
  const data = await call(['search', 'song', '--keyword', keyword, '--limit', '30', '--offset', '0']);
  if (!Array.isArray(data.records)) throw new Error('网易云搜索返回格式异常');
  return data.records.filter(s => /^[a-f\d]{32}$/i.test(s.id || '')).map(s => ({
    ...songEntry(s), id: s.id
  }));
}
async function likeSong(id, call = cli) {
  if (!/^[a-f\d]{32}$/i.test(id)) throw new Error('歌曲 ID 无效');
  await call(['song', 'like', '--songId', id]);
}
module.exports = { readLibrary, readPlaylist, searchSongs, likeSong, pages };
