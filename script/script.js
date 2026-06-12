"use strict";

const categoryLabels = {
	game: "ゲーム",
	web: "webサイト",
	music: "音楽",
};

let foldersData = { game: [], web: [], music: [] };

async function fetchFolders() {
	try {
		const res = await fetch('/api/folders');
		if (res.ok) {
			foldersData = await res.json();
		}
	} catch (e) {
		console.warn('failed to fetch folders, falling back to empty data');
	}
}

const categoryItems = document.querySelectorAll(".category-list li");
const folderTitle = document.getElementById("folder-title");
const folderList = document.getElementById("folder-list");

async function renderFolders(category) {
	const label = categoryLabels[category];
	const folders = foldersData[category] || [];

	folderTitle.textContent = `${label}のフォルダー一覧`;
	folderList.innerHTML = "";

	folders.forEach((folder) => {
		const li = document.createElement("li");
		li.className = "folder-item";

		const button = document.createElement("button");
		button.type = "button";
		button.className = "folder-toggle";
		button.setAttribute("aria-expanded", "false");

		const nameSpan = document.createElement("span");
		nameSpan.textContent = folder.name;

		const markerSpan = document.createElement("span");
		markerSpan.className = "folder-marker";
		markerSpan.textContent = "＋";

		button.appendChild(nameSpan);
		button.appendChild(markerSpan);

		const description = document.createElement("p");
		description.className = "folder-description";
		description.textContent = folder.description;

		// ダウンロードリンクを作成（サーバーの /zip/:key エンドポイントを利用）
		const key = folder.key || folder.name.replace(/[\\/\s]+/g, '_');
		const downloadLink = document.createElement("a");
		downloadLink.href = `/zip/${encodeURIComponent(key)}`;
		// 推奨: ブラウザは Content-Disposition を使うため download は任意
		downloadLink.download = `${folder.name}.zip`;
		downloadLink.className = "download-btn";
		downloadLink.textContent = "ダウンロード";
		downloadLink.setAttribute("rel", "noopener noreferrer");

		// 説明の下にボタンを追加
		description.appendChild(document.createElement("br"));
		description.appendChild(downloadLink);

		button.addEventListener("click", () => {
			const isOpen = li.classList.toggle("is-open");
			button.setAttribute("aria-expanded", String(isOpen));
			markerSpan.textContent = isOpen ? "－" : "＋";
		});

		li.appendChild(button);
		li.appendChild(description);
		folderList.appendChild(li);
	});
}

function setActiveCategory(targetItem) {
	categoryItems.forEach((item) => item.classList.remove("is-active"));
	targetItem.classList.add("is-active");
	renderFolders(targetItem.dataset.category);
}

categoryItems.forEach((item) => {
	item.addEventListener("click", () => setActiveCategory(item));
	item.addEventListener("keydown", (event) => {
		if (event.key === "Enter" || event.key === " ") {
			event.preventDefault();
			setActiveCategory(item);
		}
	});
});

// 新規作成ボタンを追加（右カラムの最後に）
const rightContainer = document.querySelector('.right-container');
const createBtn = document.createElement('a');
createBtn.href = 'upload.html';
createBtn.className = 'download-btn';
createBtn.style.display = 'inline-block';
createBtn.style.marginTop = '16px';
createBtn.textContent = '新規作成';
rightContainer.appendChild(createBtn);

// ヘッダーのログインボタン表示制御
const loginBtn = document.getElementById('login-btn');
const userLabel = document.getElementById('user-label');
function refreshUserLabel() {
	const u = localStorage.getItem('uploader');
	userLabel.textContent = u ? `投稿者: ${u}` : '';
}
if (loginBtn) {
	loginBtn.addEventListener('click', () => {
		const u = prompt('あなたの名前を入力してください');
		if (u) {
			localStorage.setItem('uploader', u);
			refreshUserLabel();
		}
	});
}
refreshUserLabel();

// 初期フェッチと初期表示
fetchFolders().then(() => renderFolders('game'));