const byId = id => document.getElementById(id);
const lists = { qq: [], ne: [] };
const loaded = { qq: false, ne: false };
let comparison = [];
const labels = { common: '共同收藏', qq: '仅 QQ', ne: '仅网易云' };
let capabilities = { qq: false, netease: false };
let visibleRows = 100;
async function initializeService() {
  if (document.querySelector('meta[name="app-static"]')) {
    byId('static-help').hidden = false;
    byId('service-note').textContent = 'GitHub Pages 预览模式 · 账号读取和收藏需要本地服务。';
    for (const id of ['qq-id', 'ne-id']) byId(id).disabled = true;
    return;
  }
  if (!['http:', 'https:'].includes(location.protocol)) return;
  try {
    const response = await fetch(new URL('api/capabilities', document.baseURI));
    if (!response.ok) return;
    capabilities = await response.json();
    if (typeof capabilities.netease !== 'boolean') return;
  } catch { return; }
  if (capabilities.netease) {
    byId('ne-online').hidden = false;
    byId('ne-online').addEventListener('click', loadNetease);
    byId('ne-playlist-panel').hidden = false;
    byId('ne-playlist').addEventListener('click', async () => {
      const button = byId('ne-playlist');
      const status = byId('ne-status');
      button.disabled = true;
      status.textContent = '正在读取歌单…';
      try {
        const id = MusicLibrary.playlistId(byId('ne-id').value, 'ne');
        const data = await api('netease-playlist', { id });
        lists.ne = MusicLibrary.parse(JSON.stringify(data.songs));
        loaded.ne = true;
        status.textContent = '已读取 ' + lists.ne.length + ' 项';
        render();
      } catch (error) { status.textContent = '读取失败：' + error.message; }
      finally { button.disabled = false; }
    });
  }
  if (capabilities.qq) {
  byId('qq-online').hidden = false;
  byId('qq-online').addEventListener('click', async () => {
    const status = byId('qq-status');
    byId('qq-online').disabled = true;
    status.textContent = '正在读取 QQ 歌单…';
    try {
      const response = await fetch(new URL('api/qq-playlist', document.baseURI), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: MusicLibrary.playlistId(byId('qq-id').value, 'qq') })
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
  byId('service-note').textContent = capabilities.netease
    ? '本地模式 · 网易云操作使用本机 CLI 登录的账号。'
    : '网页模式 · 清单只保留在当前页面。请导入各自有权使用的清单。';
  render();
}
async function api(route, body = {}) {
  const response = await fetch(new URL('api/' + route, document.baseURI), {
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
let matchRequest = 0;
async function findNetease(item) {
  const request = ++matchRequest;
  const dialog = byId('match-dialog');
  byId('match-source').textContent = item.title + ' · ' + item.artist;
  byId('match-status').textContent = '正在搜索…';
  byId('match-choice').replaceChildren();
  byId('match-like').disabled = true;
  candidates = [];
  dialog.showModal();
  try {
    const data = await api('netease-search', { keyword: (item.title + ' ' + item.artist).slice(0, 200) });
    if (request !== matchRequest || !dialog.open) return;
    candidates = data.songs;
    for (const [i, song] of candidates.entries()) {
      const option = document.createElement('option');
      option.value = i;
      option.textContent = song.title + ' · ' + song.artist + ' · ' + song.album;
      byId('match-choice').append(option);
    }
    byId('match-status').textContent = candidates.length ? '请核对歌手及版本后确认。' : '没有找到结果。';
    byId('match-like').disabled = !candidates.length;
  } catch (error) {
    if (request === matchRequest && dialog.open) byId('match-status').textContent = error.message;
  }
}
byId('match-dialog').addEventListener('close', () => { matchRequest++; candidates = []; });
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
  comparison = loaded.qq && loaded.ne ? MusicLibrary.compare(lists.qq, lists.ne) : [];
  byId('compare-note').textContent = loaded.qq && loaded.ne
    ? '比对完成。请核对同名歌曲的录音版本。'
    : '请先读取两边的清单。空收藏可粘贴 []。';
  for (const [status, id] of Object.entries({ common: 'common', qq: 'qq-only', ne: 'ne-only' }))
    byId(id).textContent = comparison.filter(r => r.status === status).length;
  byId('export-ne').disabled = !loaded.qq || !loaded.ne || !comparison.some(r => r.status === 'qq');
  byId('export-qq').disabled = !loaded.qq || !loaded.ne || !comparison.some(r => r.status === 'ne');
  byId('export-merged').disabled = !loaded.qq || !loaded.ne || !comparison.length;
  byId('batch-ne').disabled = !capabilities.netease || !loaded.qq || !loaded.ne ||
    !comparison.some(r => r.status === 'qq' && r.item.type === 'song');
  const body = byId('rows');
  body.replaceChildren();
  const filter = byId('filter').value;
  const filtered = comparison.filter(row => filter === 'all' || filter === row.status);
  for (const row of filtered.slice(0, visibleRows)) {
    const tr = document.createElement('tr');
    for (const value of [row.item.type === 'song' ? '歌曲' : '专辑', row.item.title, row.item.artist, row.item.album, labels[row.status]]) {
      const td = document.createElement('td');
      td.textContent = value;
      tr.append(td);
    }
    const action = document.createElement('td');
    if (row.status === 'qq' && row.item.type === 'song' && loaded.ne &&
        capabilities.netease) {
      const button = document.createElement('button');
      button.textContent = '查找并收藏';
      button.addEventListener('click', () => findNetease(row.item));
      action.append(button);
    }
    if (row.status === 'qq' && loaded.ne && !capabilities.netease) {
      const link = document.createElement('a');
      link.href = 'https://music.163.com/#/search/m/?s=' +
        encodeURIComponent(row.item.title + ' ' + row.item.artist) + '&type=' +
        (row.item.type === 'album' ? '10' : '1');
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = '在网易云搜索';
      action.append(link);
    }
    tr.append(action);
    body.append(tr);
  }
  byId('more-rows').hidden = filtered.length <= visibleRows;
  byId('row-count').textContent = filtered.length
    ? '显示 ' + Math.min(visibleRows, filtered.length) + ' / ' + filtered.length + ' 项' : '';
}
let batchRunning = false, batchStop = false;
const batchChoices = [];
byId('batch-close').addEventListener('click', () => {
  batchStop = true;
  if (!batchRunning) byId('batch-dialog').close();
});
byId('batch-dialog').addEventListener('cancel', event => {
  if (batchRunning) { event.preventDefault(); batchStop = true; }
});
byId('batch-ne').addEventListener('click', async () => {
  if (batchRunning) return;
  const items = comparison.filter(r => r.status === 'qq' && r.item.type === 'song').map(r => r.item);
  batchChoices.length = 0;
  byId('batch-list').replaceChildren();
  byId('batch-apply').disabled = true;
  byId('batch-dialog').showModal();
  batchRunning = true; batchStop = false;
  let skipped = 0, failed = 0;
  try {
    for (const [i, item] of items.entries()) {
      if (batchStop) break;
      byId('batch-status').textContent = '正在搜索 ' + (i + 1) + ' / ' + items.length;
      try {
        const { songs } = await api('netease-search', { keyword: (item.title + ' ' + item.artist).slice(0, 200) });
        const matches = songs.filter(s => s.title && s.artist && MusicLibrary.key(s) === MusicLibrary.key(item));
        if (matches.length !== 1) { skipped++; continue; }
        const song = matches[0];
        const label = document.createElement('label');
        const check = document.createElement('input');
        check.type = 'checkbox'; check.checked = true;
        label.append(check, document.createTextNode(' ' + song.title + ' · ' + song.artist + ' · ' + song.album));
        byId('batch-list').append(label);
        batchChoices.push({ song, check });
      } catch { failed++; }
    }
  } finally {
    batchRunning = false;
    byId('batch-status').textContent = '找到 ' + batchChoices.length + ' 项唯一匹配，跳过 ' + skipped +
      ' 项无唯一匹配，查询失败 ' + failed + ' 项。' + (batchStop ? '已停止搜索。' : '请核对并取消勾选不正确的版本。');
    byId('batch-apply').disabled = !batchChoices.length;
  }
});
byId('batch-apply').addEventListener('click', async () => {
  if (batchRunning) return;
  const selected = batchChoices.filter(c => c.check.checked && !c.done);
  if (!selected.length || !confirm('确认将勾选的 ' + selected.length + ' 首加入网易云红心？')) return;
  batchRunning = true; batchStop = false;
  byId('batch-apply').disabled = true;
  let done = 0;
  try {
    for (const choice of selected) {
      if (batchStop) break;
      byId('batch-status').textContent = '正在收藏 ' + (done + 1) + ' / ' + selected.length;
      await api('netease-like', { id: choice.song.id });
      choice.done = true; choice.check.disabled = true; choice.check.checked = false;
      lists.ne.push({ type: 'song', title: choice.song.title, artist: choice.song.artist, album: choice.song.album });
      done++;
    }
    byId('batch-status').textContent = '已提交 ' + done + ' 项。请重新读取网易云核对。';
  } catch (error) {
    byId('batch-status').textContent = '已提交 ' + done + ' 项，后续请求失败。请重新读取核对：' + error.message;
  } finally {
    batchRunning = false;
    byId('batch-apply').disabled = !batchChoices.some(c => !c.done);
    render();
  }
});

for (const platform of ['qq', 'ne']) {
  byId(platform + '-load').addEventListener('click', async () => {
    const status = byId(platform + '-status');
    try {
      const file = byId(platform + '-file').files[0];
      const input = file ? await file.text() : byId(platform + '-text').value;
      if (!file && !input.trim() && byId(platform + '-id').value.trim()) {
        status.textContent = platform === 'qq' ? capabilities.qq
          ? '请点击“读取 QQ 歌单”读取链接。'
          : '当前网页没有连接 QQ 歌单服务。此处只能导入 CSV / JSON。'
          : capabilities.netease
            ? '请点击“读取指定歌单”读取链接。'
            : '当前网页没有连接网易云歌单服务。此处只能导入 CSV / JSON。';
        return;
      }
      const format = file ? file.name.toLowerCase().endsWith('.json') ? 'json' : 'csv' : undefined;
      const parsed = MusicLibrary.parse(input, format);
      lists[platform] = parsed;
      loaded[platform] = true;
      visibleRows = 100;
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
  const data = comparison.filter(r => target === 'merged' || r.status === sourceStatus).map(r => r.item);
  if (!data.length) return;
  const csv = byId('export-format').value !== 'json';
  const content = csv ? '\uFEFF' + MusicLibrary.toCSV(data) : JSON.stringify(data, null, 2);
  const url = URL.createObjectURL(new Blob([content], { type: csv ? 'text/csv;charset=utf-8' : 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = (target === 'merged' ? '合并去重清单' : target + '-待收藏') + (csv ? '.csv' : '.json');
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
byId('export-ne').addEventListener('click', () => exportMissing('ne'));
byId('export-qq').addEventListener('click', () => exportMissing('qq'));
byId('export-merged').addEventListener('click', () => exportMissing('merged'));
byId('filter').addEventListener('change', () => { visibleRows = 100; render(); });
byId('more-rows').addEventListener('click', () => { visibleRows += 100; render(); });
render();
initializeService();
