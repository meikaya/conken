const categorySelect = document.getElementById('category-select');
const initialCategory = new URLSearchParams(window.location.search).get('category');
const uploadForm = document.getElementById('upload-form');
const submitButton = document.querySelector('#upload-form button[type="submit"]');
const uploadStatus = document.getElementById('upload-status');

if (categorySelect && initialCategory) {
  const validCategories = ['game', 'web', 'music'];
  if (validCategories.includes(initialCategory)) {
    categorySelect.value = initialCategory;
  }
}

function getUploader() {
  return String(localStorage.getItem('uploader') || '').replace(/\s+/g, '');
}

function requireLogin() {
  const uploader = getUploader();
  if (!uploader) {
    if (uploadStatus) {
      uploadStatus.textContent = 'ログインしてください';
    }
    alert('ログインしてください');
    location.href = 'index.html';
    return false;
  }
  if (uploadStatus) {
    uploadStatus.textContent = '';
  }
  localStorage.setItem('uploader', uploader);
  return true;
}

async function saveLocally(form, uploader) {
  if (!window.conkenStorage) {
    throw new Error('local storage unavailable');
  }

  const category = form.elements.category.value;
  const name = form.elements.name.value;
  const description = form.elements.description.value;
  const zipFile = form.elements.zipfile.files[0];
  const key = String(name || '').replace(/[\\/\s]+/g, '_');

  await window.conkenStorage.saveUpload({
    category,
    name,
    description,
    uploader,
    zipBlob: zipFile,
    key,
  });
}

if (submitButton) {
  submitButton.addEventListener('click', (event) => {
    if (!requireLogin()) {
      event.preventDefault();
      return;
    }

    if (!uploadForm.checkValidity()) {
      event.preventDefault();
      uploadForm.reportValidity();
    }
  });
}

uploadForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  const fd = new FormData(form);
  const uploader = getUploader();

  if (!requireLogin()) {
    return;
  }

  fd.append('uploader', uploader);

  try {
    if (uploadStatus) {
      uploadStatus.textContent = '投稿中...';
    }

    const res = await fetch('/api/upload', { method: 'POST', body: fd });
    if (res.ok) {
      // 投稿成功したらトップに戻る
      location.href = 'index.html';
    } else {
      if (res.status === 404 && window.conkenStorage) {
        await saveLocally(form, uploader);
        if (uploadStatus) {
          uploadStatus.textContent = '投稿をブラウザ内に保存しました';
        }
        location.href = 'index.html';
        return;
      }

      const err = await res.json().catch(() => ({}));
      const message = '投稿に失敗しました: ' + (err.error || res.statusText);
      if (uploadStatus) {
        uploadStatus.textContent = message;
      }
      alert(message);
    }
  } catch (error) {
    if (window.conkenStorage) {
      try {
        await saveLocally(form, uploader);
        if (uploadStatus) {
          uploadStatus.textContent = '投稿をブラウザ内に保存しました';
        }
        location.href = 'index.html';
        return;
      } catch (localError) {
        console.error(localError);
      }
    }

    const message = '投稿に失敗しました: サーバーに接続できません';
    if (uploadStatus) {
      uploadStatus.textContent = message;
    }
    alert(message);
  }
});
