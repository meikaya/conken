function mergeFolderData(baseData, extraData) {
  const merged = { game: [], web: [], music: [] };
  for (const category of Object.keys(merged)) {
    const items = [...(baseData[category] || [])];
    const seenKeys = new Set(items.map((item) => item.key || item.name));
    for (const item of extraData[category] || []) {
      const itemKey = item.key || item.name;
      if (!seenKeys.has(itemKey)) {
        items.push(item);
        seenKeys.add(itemKey);
      }
    }
    merged[category] = items;
  }
  return merged;
}

async function loadMyPageData(user) {
  let data = { game: [], web: [], music: [] };
  try {
    const response = await fetch(`/api/myuploads?user=${encodeURIComponent(user)}`);
    if (!response.ok) {
      throw new Error(`api myuploads request failed: ${response.status}`);
    }
    data = await response.json();
  } catch (error) {
    data = { game: [], web: [], music: [] };
  }

  if (window.conkenStorage) {
    const localData = await window.conkenStorage.getUploadsByUser(user);
    data = mergeFolderData(data, localData);
  }

  return data;
}

async function renderMyPage(user) {
  document.getElementById('user-info').textContent = `ログイン中: ${user}`;
  const data = await loadMyPageData(user);
  const container = document.getElementById('my-list');
  container.innerHTML = '';

  for (const cat of Object.keys(data)) {
    const items = data[cat];
    if (!items || items.length === 0) continue;
    const h = document.createElement('h3');
    h.textContent = cat;
    container.appendChild(h);

    items.forEach((it) => {
      const box = document.createElement('div');
      box.className = 'folder-item';
      const title = document.createElement('div');
      title.style.display = 'flex';
      title.style.justifyContent = 'space-between';
      title.innerHTML = `<strong>${it.name}</strong>`;
      const btns = document.createElement('div');
      const useLocalStorage = it.source === 'local' && window.conkenStorage;

      const del = document.createElement('button');
      del.textContent = '削除';
      del.addEventListener('click', async () => {
        if (!confirm('本当に削除しますか？')) return;

        try {
          if (useLocalStorage) {
            await window.conkenStorage.deleteUpload(it.key, user);
          } else {
            const res = await fetch(`/api/upload/${encodeURIComponent(it.key)}?user=${encodeURIComponent(user)}`, { method: 'DELETE' });
            if (!res.ok) {
              const e = await res.json().catch(() => ({}));
              throw new Error(e.error || res.statusText);
            }
          }
          alert('削除しました');
          renderMyPage(user);
        } catch (error) {
          alert('削除に失敗しました: ' + error.message);
        }
      });

      const edit = document.createElement('button');
      edit.textContent = '説明編集';
      edit.addEventListener('click', async () => {
        const newDesc = prompt('新しい説明を入力してください', it.description || '');
        if (newDesc === null) return;

        try {
          if (useLocalStorage) {
            await window.conkenStorage.updateDescription(it.key, user, newDesc);
          } else {
            const res = await fetch(`/api/upload/${encodeURIComponent(it.key)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user, description: newDesc }) });
            if (!res.ok) {
              const e = await res.json().catch(() => ({}));
              throw new Error(e.error || res.statusText);
            }
          }
          alert('更新しました');
          renderMyPage(user);
        } catch (error) {
          alert('更新に失敗しました: ' + error.message);
        }
      });

      const dl = document.createElement('a');
      dl.href = it.downloadUrl || `/zip/${encodeURIComponent(it.key)}`;
      dl.className = 'download-btn';
      dl.textContent = 'ダウンロード';
      btns.appendChild(dl);
      btns.appendChild(edit);
      btns.appendChild(del);
      title.appendChild(btns);
      box.appendChild(title);

      const p = document.createElement('p');
      p.className = 'folder-description';
      p.style.display = 'block';
      p.textContent = it.description || '';
      box.appendChild(p);
      container.appendChild(box);
    });
  }
}

// 簡易ログイン
let user = localStorage.getItem('uploader');
if (!user) {
  alert('ログインしてください');
  location.href = 'index.html';
} else {
  user = String(user).replace(/\s+/g, '');
  localStorage.setItem('uploader', user);
}
if (user) {
  renderMyPage(user);
}
