(function () {
  const DB_NAME = 'conken-static';
  const DB_VERSION = 1;
  const STORE_NAME = 'uploads';
  const CATEGORIES = ['game', 'web', 'music'];

  function normalizeUserName(value) {
    return String(value || '').replace(/\s+/g, '');
  }

  function openDb() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'key' });
          store.createIndex('category', 'category', { unique: false });
          store.createIndex('uploader', 'uploader', { unique: false });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function withStore(mode, handler) {
    const db = await openDb();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, mode);
        const store = tx.objectStore(STORE_NAME);
        const result = handler(store, tx, resolve, reject);

        tx.oncomplete = () => {
          if (result !== undefined) {
            resolve(result);
          }
        };
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error || new Error('transaction aborted'));
      });
    } finally {
      db.close();
    }
  }

  async function saveUpload(record) {
    const normalizedUploader = normalizeUserName(record.uploader);
    const uploadRecord = {
      key: record.key || `${Date.now()}_${Math.random().toString(36).slice(2)}`,
      category: record.category,
      name: record.name,
      description: record.description || '',
      uploader: normalizedUploader,
      zipBlob: record.zipBlob,
      createdAt: record.createdAt || Date.now(),
    };

    await withStore('readwrite', (store) => store.put(uploadRecord));
    return uploadRecord;
  }

  async function getUploads() {
    return withStore('readonly', (store, tx, resolve, reject) => {
      const request = store.getAll();
      request.onsuccess = () => {
        const records = request.result || [];
        const result = { game: [], web: [], music: [] };
        for (const category of CATEGORIES) {
          result[category] = records
            .filter((item) => item.category === category)
            .map((item) => ({
              key: item.key,
              name: item.name,
              description: item.description || '',
              uploader: normalizeUserName(item.uploader),
              downloadUrl: item.zipBlob ? URL.createObjectURL(item.zipBlob) : '',
              source: 'local',
            }));
        }
        resolve(result);
      };
      request.onerror = () => reject(request.error);
    });
  }

  async function getUploadsByUser(user) {
    const normalizedUser = normalizeUserName(user);
    const all = await getUploads();
    const result = { game: [], web: [], music: [] };
    for (const category of CATEGORIES) {
      result[category] = (all[category] || []).filter((item) => item.uploader === normalizedUser || !item.uploader);
    }
    return result;
  }

  async function deleteUpload(key, user) {
    const normalizedUser = normalizeUserName(user);
    return withStore('readwrite', (store, tx, resolve, reject) => {
      const request = store.get(key);
      request.onsuccess = () => {
        const current = request.result;
        if (!current || normalizeUserName(current.uploader) !== normalizedUser) {
          reject(new Error('not found or not owner'));
          return;
        }
        const deleteRequest = store.delete(key);
        deleteRequest.onsuccess = () => resolve(true);
        deleteRequest.onerror = () => reject(deleteRequest.error);
      };
      request.onerror = () => reject(request.error);
    });
  }

  async function updateDescription(key, user, description) {
    const normalizedUser = normalizeUserName(user);
    return withStore('readwrite', (store, tx, resolve, reject) => {
      const request = store.get(key);
      request.onsuccess = () => {
        const current = request.result;
        if (!current || normalizeUserName(current.uploader) !== normalizedUser) {
          reject(new Error('not found or not owner'));
          return;
        }
        current.description = description;
        const putRequest = store.put(current);
        putRequest.onsuccess = () => resolve(true);
        putRequest.onerror = () => reject(putRequest.error);
      };
      request.onerror = () => reject(request.error);
    });
  }

  async function getUploadBlob(key) {
    return withStore('readonly', (store, tx, resolve, reject) => {
      const request = store.get(key);
      request.onsuccess = () => {
        const record = request.result;
        resolve(record && record.zipBlob ? record.zipBlob : null);
      };
      request.onerror = () => reject(request.error);
    });
  }

  async function buildFolderData() {
    return getUploads();
  }

  window.conkenStorage = {
    normalizeUserName,
    saveUpload,
    getUploads,
    getUploadsByUser,
    deleteUpload,
    updateDescription,
    getUploadBlob,
    buildFolderData,
  };
})();