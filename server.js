const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const netease = require('./netease.js');

const files = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/style.css', ['style.css', 'text/css; charset=utf-8']],
  ['/library.js', ['library.js', 'text/javascript; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']]
]);

async function readQQPlaylist(id, key, request = fetch) {
  if (!/^\d+$/.test(id) || !Number.isSafeInteger(Number(id))) throw new Error('请输入有效的数字歌单 ID');
  if (!key) throw new Error('本地未配置 QQMUSIC_API_KEY');
  const songs = [];
  for (let page = 0; page < 1000; page++) {
    const response = await request('https://a.y.qq.com/playlists/detail', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(30000),
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      body: JSON.stringify({ params: { dissId: Number(id), page }, comm: { skill_version: '0.0.5' } })
    });
    if (!response.ok) throw new Error('QQ 接口请求失败，HTTP ' + response.status);
    const data = await response.json();
    if ((data.ret && data.ret !== 0) || (data.sub_ret && data.sub_ret !== 0)) throw new Error('QQ 接口未授权或请求失败');
    if (!Array.isArray(data.trackList)) throw new Error('QQ 接口返回格式异常');
    for (const track of data.trackList) {
      if (!track.songName || !track.singerName) throw new Error('歌单中存在缺少名称或歌手的歌曲');
      songs.push({ type: 'song', title: track.songName, artist: track.singerName, album: '' });
    }
    if (!data.hasMore) return songs;
    if (!data.trackList.length) throw new Error('QQ 歌单分页未返回歌曲');
  }
  throw new Error('歌单分页超过限制');
}

function createServer({ mode = process.env.APP_MODE || 'local' } = {}) {
  const local = mode === 'local';
  return http.createServer(async (req, res) => {
    const send = (code, data) => {
      res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(data));
    };
    if (req.method === 'GET' && req.url === '/api/capabilities') {
      return send(200, { mode: local ? 'local' : 'hosted', qq: Boolean(process.env.QQMUSIC_API_KEY), netease: local });
    }
    const routes = ['/api/qq-playlist', ...(local ? ['/api/netease-library', '/api/netease-playlist', '/api/netease-search', '/api/netease-like'] : [])];
    if (req.method === 'POST' && routes.includes(req.url)) {
      if (req.headers.origin && !['http://' + req.headers.host, 'https://' + req.headers.host].includes(req.headers.origin)) return send(403, { error: '请求来源不匹配' });
      try {
        let body = '';
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 1024) throw new Error('请求过长');
        }
        const { id, keyword } = JSON.parse(body || '{}');
        if (req.url === '/api/netease-library') return send(200, { songs: await netease.readLibrary() });
        if (req.url === '/api/netease-playlist') return send(200, { songs: await netease.readPlaylist(String(id || '')) });
        if (req.url === '/api/netease-search') {
          if (typeof keyword !== 'string' || !keyword.trim() || keyword.length > 200) throw new Error('搜索内容无效');
          return send(200, { songs: await netease.searchSongs(keyword) });
        }
        if (req.url === '/api/netease-like') {
          await netease.likeSong(String(id || ''));
          return send(200, { ok: true });
        }
        const songs = await readQQPlaylist(String(id || ''), process.env.QQMUSIC_API_KEY);
        return send(200, { songs });
      } catch (error) {
        return send(400, { error: error.name === 'TimeoutError' ? 'QQ 接口请求超时' : error.message });
      }
    }
    const file = files.get(req.url);
    if (req.method !== 'GET' || !file) return send(404, { error: '页面不存在' });
    try {
      const content = await fs.readFile(path.join(__dirname, file[0]));
      res.writeHead(200, { 'Content-Type': file[1] });
      res.end(content);
    } catch { send(500, { error: '无法读取页面' }); }
  });
}
if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  const host = !process.env.APP_MODE || process.env.APP_MODE === 'local' ? '127.0.0.1' : '0.0.0.0';
  createServer().listen(port, host, () => console.log('音乐收藏搬家已启动，端口 ' + port));
}
module.exports = { readQQPlaylist, createServer };
