const byId = id => document.getElementById(id);
const lists = { qq: [], ne: [] };
const loaded = { qq: false, ne: false };
let comparison = [];
const labels = { common: '共同收藏', qq: '仅 QQ', ne: '仅网易云' };
if (location.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(location.hostname)) {
  byId('ne-online').hidden = false;
  byId('ne-online').addEventListener('click', loadNetease);
  byId('qq-online').hidden = false;
  byId('qq-online').addEventListener('click', async () => {
    const status = byId('qq-status');
    byId('qq-online').disabled = true;
    status.textContent = '正在读取 QQ 歌单…';
    try {
      const response = await fetch('/api/qq-playlist', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: byId('qq-id').value.trim() })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || '读取失败');
      lists.qq = MusicLibrary.parse(JSON.stringify(data.songs));
      loaded.qq = true;
      status.textContent = '已读取 ' + lists.qq.length + ' 首歌曲';
      render();
    } catch (error) { status.textContent = '读取失败：' + error.message; }
    finally { byId('qq-online').disabled = false; }
  });
}
async function api(route, body = {}) {
  const response = await fetch('/api/' + route, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || '请求失败');
  return data;
}
async function loadNetease() {
  const status = byId('ne-status');
  byId('ne-online').disabled = true;
  status.textContent = '正在读取网易云收藏…';
  try {
    const data = await api('netease-library');
    lists.ne = MusicLibrary.parse(JSON.stringify(data.songs));
    loaded.ne = true;
    status.textContent = '已读取 ' + lists.ne.length + ' 项';
    render();
  } catch (error) { status.textContent = '读取失败：' + error.message; }
  finally { byId('ne-online').disabled = false; }
}
let candidates = [];
async function findNetease(item) {
  const dialog = byId('match-dialog');
  byId('match-source').textContent = item.title + ' · ' + item.artist;
  byId('match-status').textContent = '正在搜索…';
  byId('match-choice').replaceChildren();
  byId('match-like').disabled = true;
  candidates = [];
  dialog.showModal();
  try {
    const data = await api('netease-search', { keyword: (item.title + ' ' + item.artist).slice(0, 200) });
    candidates = data.songs;
    for (const [i, song] of candidates.entries()) {
      const option = document.createElement('option');
      option.value = i;
      option.textContent = song.title + ' · ' + song.artist + ' · ' + song.album;
      byId('match-choice').append(option);
    }
    byId('match-status').textContent = candidates.length ? '请核对歌手及版本后确认。' : '没有找到结果。';
    byId('match-like').disabled = !candidates.length;
  } catch (error) { byId('match-status').textContent = error.message; }
}
byId('match-close').addEventListener('click', () => byId('match-dialog').close());
byId('match-like').addEventListener('click', async () => {
  const song = candidates[Number(byId('match-choice').value)];
  if (!song) return;
  byId('match-like').disabled = true;
  try {
    await api('netease-like', { id: song.id });
    byId('match-status').textContent = '已提交收藏，请重新读取网易云核对。';
    lists.ne.push({ type: 'song', title: song.title, artist: song.artist, album: song.album });
    render();
  } catch (error) {
    byId('match-status').textContent = '请求失败，请重新读取收藏核对后再试：' + error.message;
  }
});

function render() {
  comparison = MusicLibrary.compare(lists.qq, lists.ne);
  for (const [status, id] of Object.entries({ common: 'common', qq: 'qq-only', ne: 'ne-only' }))
    byId(id).textContent = comparison.filter(r => r.status === status).length;
  byId('export-ne').disabled = !loaded.qq || !loaded.ne || !comparison.some(r => r.status === 'qq');
  byId('export-qq').disabled = !loaded.qq || !loaded.ne || !comparison.some(r => r.status === 'ne');
  const body = byId('rows');
  body.replaceChildren();
  const filter = byId('filter').value;
  for (const row of comparison) {
    if (filter !== 'all' && filter !== row.status) continue;
    const tr = document.createElement('tr');
    for (const value of [row.item.type === 'song' ? '歌曲' : '专辑', row.item.title, row.item.artist, row.item.album, labels[row.status]]) {
      const td = document.createElement('td');
      td.textContent = value;
      tr.append(td);
    }
    const action = document.createElement('td');
    if (row.status === 'qq' && row.item.type === 'song' && loaded.ne &&
        location.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(location.hostname)) {
      const button = document.createElement('button');
      button.textContent = '查找并收藏';
      button.addEventListener('click', () => findNetease(row.item));
      action.append(button);
    }
    tr.append(action);
    body.append(tr);
  }
}

for (const platform of ['qq', 'ne']) {
  byId(platform + '-load').addEventListener('click', async () => {
    const status = byId(platform + '-status');
    try {
      const file = byId(platform + '-file').files[0];
      const input = file ? await file.text() : byId(platform + '-text').value;
      const format = file ? file.name.toLowerCase().endsWith('.json') ? 'json' : 'csv' : undefined;
      const parsed = MusicLibrary.parse(input, format);
      lists[platform] = parsed;
      loaded[platform] = true;
      status.textContent = '已读取 ' + parsed.length + ' 项（已去重）';
      render();
    } catch (error) {
      status.textContent = '读取失败：' + error.message + '。原清单保持不变。';
    }
  });
  byId(platform + '-file').addEventListener('change', () => {
    byId(platform + '-status').textContent = byId(platform + '-file').files.length ? '已选文件，点击读取清单。' : '';
  });
  byId(platform + '-text').addEventListener('input', () => {
    byId(platform + '-file').value = '';
  });
}
function exportMissing(target) {
  const sourceStatus = target === 'ne' ? 'qq' : 'ne';
  const data = comparison.filter(r => r.status === sourceStatus).map(r => r.item);
  if (!data.length) return;
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = target + '-待收藏.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
byId('export-ne').addEventListener('click', () => exportMissing('ne'));
byId('export-qq').addEventListener('click', () => exportMissing('qq'));
byId('filter').addEventListener('change', render);
render();
