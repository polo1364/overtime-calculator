# GitHub Pages 部署指南

## 📦 需要上傳的檔案

### ✅ 網站運作必須的檔案

```
✅ index.html              # 主頁面
✅ styles.css              # 主要樣式
✅ uiverse.css             # 元件樣式
✅ motion.js               # 動畫
✅ vendor/gsap.min.js      # 動畫函式庫
✅ assets/icons.svg        # App 圖示
✅ manifest.json           # PWA 設定
✅ service-worker.js       # 離線快取
```

除了 `service-worker.js` 本身，其餘 7 個檔案就是 Service Worker 的離線快取清單。少了任何一個，Service Worker 會安裝失敗，離線功能就不能用。

### 📝 建議一起上傳

```
✅ README.md               # 專案說明
✅ DEPLOY.md               # 本文件
✅ .gitignore
✅ verify-*.mjs、fixtures/ # 測試腳本與測試資料
```

### ❌ 不需要上傳

```
❌ *.bak、*.backup         # 備份檔（.gitignore 已排除）
❌ .DS_Store、Thumbs.db    # 系統檔
❌ node_modules/
```

## 🚀 部署步驟

### 第一次部署

1. **建立倉庫**
   - 登入 GitHub，點右上角 "+" → "New repository"
   - 輸入倉庫名稱（例如 `overtime-calculator`）
   - 免費帳號要選 Public，GitHub Pages 才能使用

2. **推送檔案**

   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git remote add origin https://github.com/你的用戶名/你的倉庫名.git
   git branch -M main
   git push -u origin main
   ```

3. **啟用 GitHub Pages**
   - 進入倉庫 Settings → Pages
   - Source 選 "Deploy from a branch"
   - Branch 選 `main`，Folder 選 `/ (root)`
   - 按 Save

4. **開啟網站**
   - 等幾分鐘後開啟 `https://你的用戶名.github.io/你的倉庫名/`

### 之後更新

推送到 `main` 之後，GitHub Pages 會自動重新部署，通常幾分鐘內生效。

## ⚙️ 路徑設定

**不需要手動修改任何路徑。** 不論網站放在 `https://username.github.io/` 還是 `https://username.github.io/repository-name/`，都能直接運作：

- `index.html` 用相對路徑註冊 Service Worker（`./service-worker.js`）。
- `service-worker.js` 會從自己的網址自動算出所在目錄（`BASE_PATH`）。
- `manifest.json` 的 `start_url` 與圖示都是相對路徑。

## 🔄 發布新版本時

已安裝的使用者要拿到新版，需要讓舊的離線快取失效：

1. 修改 `service-worker.js` 第一行的 `CACHE_NAME`，把版本號加一（例如 `salary-neo-brutal-v20` → `v21`）。
2. `verify-ui-contract.mjs` 裡有一行檢查同一個版本號，要一起改。
3. 若新增了網站運作必須的檔案，把它加進 `service-worker.js` 的 `urlsToCache`。
4. 推送前先跑測試：

   ```bash
   node verify-payslip.mjs
   ```

   ```bash
   node verify-pension.mjs
   ```

   ```bash
   node verify-ui-contract.mjs
   ```

使用者下次開啟時會自動換成新版；若當下月曆已填了時數，會等再下一次開啟才更新，避免填到一半被重新整理。

## 🔍 驗證部署

部署完成後檢查：

1. ✅ 網站可以正常開啟，頁首版本號是新的
2. ✅ Service Worker 已註冊（F12 → Application → Service Workers）
3. ✅ 快取清單完整（F12 → Application → Cache Storage，應有 8 筆：上面除 `service-worker.js` 以外的 7 個檔案，加上一筆網站根路徑 `/`）
4. ✅ 可以安裝成 App（網址列出現安裝圖示，或手機選單的「加入主畫面」）
5. ✅ 圖示正常顯示
6. ✅ 開啟飛航模式後重新整理，網站仍可使用

## 🐛 常見問題

### 看到的還是舊版
- 確認 `CACHE_NAME` 有更新版本號
- 把分頁或 App 完全關掉再重開一次
- 電腦上可在 F12 → Application → Service Workers 按 "Unregister"，再重新整理

### Service Worker 未註冊或安裝失敗
- 確認上面的必要檔案都已上傳，路徑大小寫正確
- 必須透過 HTTPS 開啟（GitHub Pages 自動提供）；本機測試請用 `localhost`
- 查看瀏覽器主控台的錯誤訊息

### 圖示未顯示
- 確認 `assets/icons.svg` 已上傳
- 確認 `manifest.json` 的圖示路徑是 `./assets/icons.svg`
- 清除瀏覽器快取後重試

### 無法安裝成 App
- 確認 `manifest.json` 格式正確
- 必須是 HTTPS，且 Service Worker 已成功註冊
- iOS 請用 Safari 的「分享 → 加入主畫面」

## 📱 測試清單

- [ ] 電腦瀏覽器（Chrome、Edge、Firefox）
- [ ] 手機瀏覽器（iOS Safari、Android Chrome）
- [ ] 安裝成 App
- [ ] 離線使用
- [ ] 手機版面：月曆、底部操作列、記錄本
- [ ] 淺色與深色外觀
- [ ] 存成圖片、列印／存 PDF
- [ ] 匯出備份檔、從備份檔還原
