document.getElementById('upload-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  const fd = new FormData(form);

  // add uploader from localStorage; if missing, prompt the user
  let uploader = localStorage.getItem('uploader');
  if (!uploader) {
    uploader = prompt('投稿者名を入力してください（マイページで管理されます）');
    if (!uploader) return alert('投稿者名が必要です');
    localStorage.setItem('uploader', uploader);
  }
  fd.append('uploader', uploader);

  const res = await fetch('/api/upload', { method: 'POST', body: fd });
  if (res.ok) {
    // 投稿成功したらトップに戻る
    location.href = 'index.html';
  } else {
    const err = await res.json().catch(() => ({}));
    alert('投稿に失敗しました: ' + (err.error || res.statusText));
  }
});
