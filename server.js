const express = require('express');
const multer = require('multer');
const AdmZip = require('adm-zip');
const archiver = require('archiver');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

const DATA_FILE = path.join(__dirname, 'data.json');
const FOLDER_ROOT = path.join(__dirname, 'folder');
const UPLOADS = path.join(__dirname, 'uploads');

if (!fs.existsSync(FOLDER_ROOT)) fs.mkdirSync(FOLDER_ROOT);
if (!fs.existsSync(UPLOADS)) fs.mkdirSync(UPLOADS);

const upload = multer({ dest: UPLOADS });

// Serve workspace static files (index.html, css/, script/, upload page, etc.)
app.use(express.static(__dirname));

// Helper: load existing data.json or create default structure
function loadData() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    return JSON.parse(raw);
  } catch (e) {
    return { game: [], web: [], music: [] };
  }
}

function saveData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function normalizeUserName(value) {
  return String(value || '').replace(/\s+/g, '');
}

app.get('/api/folders', (req, res) => {
  const data = loadData();
  res.json(data);
});

app.post('/api/upload', upload.single('zipfile'), (req, res) => {
  const { category, name, description, uploader } = req.body;
  if (!category || !name || !req.file || !uploader) {
    return res.status(400).json({ error: 'category, name, uploader and zipfile are required' });
  }

  const normalizedUploader = normalizeUserName(uploader);

  const safeName = name.replace(/[\\/\s]+/g, '_');
  const destDir = path.join(FOLDER_ROOT, safeName);
  if (!fs.existsSync(destDir)) fs.mkdirSync(destDir);

  try {
    // Extract uploaded zip into folder/<safeName>
    const zip = new AdmZip(req.file.path);
    zip.extractAllTo(destDir, true);

    // 削除: 元のZIPをフォルダ内に残していたため、後のZIP配信で入れ子になってしまっていました。
    // 展開後はアップロード一時ファイルを削除して入れ子を防ぎます。
    if (fs.existsSync(req.file.path)) {
      try { fs.unlinkSync(req.file.path); } catch (e) { console.warn('failed to remove uploaded tmp file', e); }
    }

    // List files extracted
    const files = fs.readdirSync(destDir).filter(f => f !== `${safeName}.zip`);

    // Update metadata (store safe key for filesystem and original name for display)
    const data = loadData();
    if (!data[category]) data[category] = [];
    data[category].push({ name, description, files, key: safeName, uploader: normalizedUploader });
    saveData(data);

    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'failed to process zip' });
  }
});

// 指定された名前のフォルダまたはファイルをZIPで配信する
// 例: GET /zip/アクションゲームA
app.get('/zip/:name', (req, res) => {
  const name = req.params.name;
  const folderPath = path.join(__dirname, 'folder', name);
  const filePath = path.join(__dirname, 'folder', `${name}.pdf`);

  res.setHeader('Content-Type', 'application/zip');
  // 表示用の元の名前が metadata にあればそれをファイル名に使う
  const data = loadData();
  let displayName = name;
  for (const cat of Object.keys(data)) {
    const found = (data[cat] || []).find((it) => it.key === name || it.name === name);
    if (found) {
      displayName = found.name;
      break;
    }
  }
  const zipName = `${displayName}.zip`;
  // 非ASCII名に対応
  res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(zipName)}`);

  const archive = archiver('zip', { zlib: { level: 9 } });
  archive.on('error', (err) => {
    console.error('Archive error', err);
    res.status(500).send('Server error');
  });

  archive.pipe(res);

  if (fs.existsSync(folderPath) && fs.statSync(folderPath).isDirectory()) {
    // フォルダ全体をZIPに追加
    archive.directory(folderPath, false);
    archive.finalize();
    return;
  }

  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    // 単一ファイルをZIPに詰める
    archive.append(fs.createReadStream(filePath), { name: `${name}.pdf` });
    archive.finalize();
    return;
  }

  res.status(404).send('Not found');
});

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});

// ユーザーの投稿一覧を返す
app.get('/api/myuploads', (req, res) => {
  const user = normalizeUserName(req.query.user);
  if (!user) return res.status(400).json({ error: 'user query required' });
  const data = loadData();
  const result = {};
  for (const cat of Object.keys(data)) {
    result[cat] = (data[cat] || []).filter((it) => !it.uploader || normalizeUserName(it.uploader) === user);
  }
  res.json(result);
});

// 投稿の説明を編集（name 変更は未対応）
app.put('/api/upload/:key', express.json(), (req, res) => {
  const key = req.params.key;
  const { user, description } = req.body;
  const normalizedUser = normalizeUserName(user);
  if (!user) return res.status(400).json({ error: 'user required' });
  const data = loadData();
  let found = false;
  for (const cat of Object.keys(data)) {
    const item = (data[cat] || []).find((it) => it.key === key && normalizeUserName(it.uploader) === normalizedUser);
    if (item) {
      if (description !== undefined) item.description = description;
      found = true;
      break;
    }
  }
  if (!found) return res.status(404).json({ error: 'not found or not owner' });
  saveData(data);
  res.json({ ok: true });
});

// 投稿を削除
app.delete('/api/upload/:key', (req, res) => {
  const key = req.params.key;
  const user = normalizeUserName(req.query.user);
  if (!user) return res.status(400).json({ error: 'user query required' });
  const data = loadData();
  let removed = false;
  for (const cat of Object.keys(data)) {
    const idx = (data[cat] || []).findIndex((it) => it.key === key && normalizeUserName(it.uploader) === user);
    if (idx !== -1) {
      // remove folder
      const destDir = path.join(FOLDER_ROOT, key);
      if (fs.existsSync(destDir)) {
        fs.rmSync(destDir, { recursive: true, force: true });
      }
      data[cat].splice(idx, 1);
      removed = true;
      break;
    }
  }
  if (!removed) return res.status(404).json({ error: 'not found or not owner' });
  saveData(data);
  res.json({ ok: true });
});
