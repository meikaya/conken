function renderMyPage(user) {
  document.getElementById('user-info').textContent = `ログイン中: ${user}`;
  fetch(`/api/myuploads?user=${encodeURIComponent(user)}`)
    .then((r) => r.json())
    .then((data) => {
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
          const del = document.createElement('button');
          del.textContent = '削除';
          del.addEventListener('click', async () => {
            if (!confirm('本当に削除しますか？')) return;
            const res = await fetch(`/api/upload/${encodeURIComponent(it.key)}?user=${encodeURIComponent(user)}`, { method: 'DELETE' });
            if (res.ok) {
              alert('削除しました');
              renderMyPage(user);
            } else {
              const e = await res.json().catch(() => ({}));
              alert('削除に失敗しました: ' + (e.error || res.statusText));
            }
          });
          const edit = document.createElement('button');
          edit.textContent = '説明編集';
          edit.addEventListener('click', async () => {
            const newDesc = prompt('新しい説明を入力してください', it.description || '');
            if (newDesc === null) return;
            const res = await fetch(`/api/upload/${encodeURIComponent(it.key)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user, description: newDesc }) });
            if (res.ok) {
              alert('更新しました');
              renderMyPage(user);
            } else {
              const e = await res.json().catch(() => ({}));
              alert('更新に失敗しました: ' + (e.error || res.statusText));
            }
          });
          const dl = document.createElement('a');
          dl.href = `/zip/${encodeURIComponent(it.key)}`;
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
    });
}

// 簡易ログイン
let user = localStorage.getItem('uploader');
if (!user) {
  user = prompt('マイページに表示するあなたの名前を入力してください');
  if (user) localStorage.setItem('uploader', user);
}
if (!user) {
  document.getElementById('user-info').textContent = '未ログイン';
} else {
  renderMyPage(user);
}
