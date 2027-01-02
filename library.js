(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MusicLibrary = factory();
})(globalThis, function () {
  function parseCSV(input) {
    const rows = [];
    let row = [], field = '', quoted = false;
    const text = input.replace(/^\uFEFF/, '');
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (c === '"') {
        if (quoted && text[i + 1] === '"') { field += '"'; i++; }
        else quoted = !quoted;
      } else if (!quoted && c === ',') { row.push(field); field = ''; }
      else if (!quoted && (c === '\n' || c === '\r')) {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(field); rows.push(row); row = []; field = '';
      } else field += c;
    }
    if (quoted) throw new Error('CSV 引号未闭合');
    if (field || row.length) { row.push(field); rows.push(row); }
    return rows.filter(r => r.some(v => v.trim()));
  }
  function parse(input, format) {
    const text = input.trim().replace(/^\uFEFF/, '');
    if (!text) throw new Error('清单为空');
    let data;
    if (format === 'json' || (!format && text.startsWith('['))) {
      data = JSON.parse(text);
    } else {
      const [head, ...rows] = parseCSV(text);
      if (!head) throw new Error('缺少 CSV 表头');
      const keys = head.map(v => v.trim().toLowerCase());
      if (!['type', 'title', 'artist'].every(k => keys.includes(k))) throw new Error('CSV 需要 type、title、artist 表头');
      data = rows.map(r => Object.fromEntries(keys.map((k, i) => [k, r[i] || ''])));
    }
    if (!Array.isArray(data)) throw new Error('需要对象数组');
    const unique = new Map();
    data.forEach((item, i) => {
      if (!item || typeof item !== 'object') throw new Error('第 ' + (i + 1) + ' 项格式错误');
      const entry = Object.fromEntries(['type', 'title', 'artist', 'album'].map(k => [k, String(item[k] || '').trim()]));
      entry.type = entry.type.toLowerCase();
      if (!['song', 'album'].includes(entry.type) || !entry.title || !entry.artist)
        throw new Error('第 ' + (i + 1) + ' 项需要有效类型、名称和歌手');
      if (!unique.has(key(entry))) unique.set(key(entry), entry);
    });
    return [...unique.values()];
  }
  function key(item) {
    const norm = s => s.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
    return JSON.stringify([item.type, norm(item.title), norm(item.artist)]);
  }
  function compare(qq, ne) {
    const map = new Map();
    for (const item of qq) map.set(key(item), { item, qq: true, ne: false });
    for (const item of ne) {
      const existing = map.get(key(item));
      if (existing) existing.ne = true;
      else map.set(key(item), { item, qq: false, ne: true });
    }
    return [...map.values()].map(r => ({ ...r, status: r.qq && r.ne ? 'common' : r.qq ? 'qq' : 'ne' }));
  }
  function playlistId(input, platform) {
    if (!['qq', 'ne'].includes(platform)) throw new Error('未知音乐平台');
    const value = String(input || '').trim();
    if (/^\d+$/.test(value)) return value;
    let url;
    try { url = new URL(value); } catch { throw new Error('请输入歌单 ID 或完整分享链接'); }
    const hosts = platform === 'qq'
      ? ['y.qq.com', 'i.y.qq.com']
      : ['music.163.com', 'y.music.163.com'];
    if (!['http:', 'https:'].includes(url.protocol) || !hosts.includes(url.hostname))
      throw new Error('链接与所选音乐平台不一致');
    const hash = url.hash.slice(1);
    const hashPath = hash.split('?')[0];
    const path = hashPath.startsWith('/') ? hashPath : url.pathname;
    const hashQuery = new URLSearchParams(hash.includes('?') ? hash.split('?').slice(1).join('?') : '');
    const match = path.match(/\/(?:playlist|playsquare)\/(\d+)\/?$/i);
    const isPlaylist = /\/playlist\/?$/i.test(path) ||
      (platform === 'qq' && /\/details\/taoge\.html$/i.test(path));
    const id = match?.[1] || (isPlaylist && (hashQuery.get('id') || url.searchParams.get('id')));
    if (!id || !/^\d+$/.test(id)) throw new Error('暂不支持此分享链接，请输入数字歌单 ID');
    return id;
  }
  function toCSV(items) {
    const fields = ['type', 'title', 'artist', 'album'];
    const quote = value => {
      const text = String(value ?? '');
      return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
    };
    return [fields.join(','), ...items.map(item => fields.map(field => quote(item[field])).join(','))].join('\r\n');
  }
  return { parse, key, compare, playlistId, toCSV };
});
