# 大瑞科技薪資管理系統

薪資與加班費試算工具，純前端網頁，可安裝成手機 App（PWA）並離線使用。

## 功能特色

- 📅 **自動結算區間** - 每月 7 日（遇週末提前到週五）起，自動帶出剛結束的那一期（21 日～次月 20 日）；可用「上一期／下一期」切換
- ⏰ **加班時數月曆** - 自動判斷平日、週末、國定假日與颱風假的費率；時數會自動儲存
- 📒 **加班記錄本** - 平時隨手記錄，結算時一鍵帶入月曆
- 💰 **完整薪資試算** - 本薪、全勤、伙食、加班費、誤餐費、加班時數獎金
- 🏥 **請假與扣款** - 事假、家庭照顧假扣全薪，病假扣半薪；婚假、喪假、產假、陪產假不扣薪
- 🛡️ **保險與勞退** - 勞保、健保（眷屬最多計 3 口）、勞退自提（2026 年分級表）、補充保費
- 📊 **各期實領比較** - 自動記下每期試算結果，並顯示與上期的差額
- 🖼️ **輸出** - 薪資單可存成圖片，或列印／存成 PDF
- 💾 **備份與還原** - 加班記錄、月曆時數與歷史可匯出成檔案，換手機時還原
- 🌗 **外觀** - 淺色、深色、跟隨系統
- 📱 **PWA** - 可安裝、可離線使用

## 檔案結構

```
overtime-calculator/
├── index.html                 # 主頁面與所有計算邏輯
├── styles.css                 # 主要樣式（含手機版與深色模式）
├── uiverse.css                # 按鈕與輸入框等元件樣式
├── motion.js                  # 動畫
├── vendor/gsap.min.js         # 動畫函式庫（本機檔，不走 CDN）
├── assets/icons.svg           # App 圖示（網站圖示與 PWA 圖示共用）
├── manifest.json              # PWA 設定
├── service-worker.js          # 離線快取
├── fixtures/                  # 測試用資料（勞退分級表、介面基準）
├── verify-payslip.mjs         # 測試：薪資計算
├── verify-pension.mjs         # 測試：勞退分級
├── verify-ui-contract.mjs     # 測試：介面與資料約定
├── verify-features.mjs        # 測試：保險級距、區間切換、備份資料驗證
├── verify-pension-browser.cjs # 測試：瀏覽器流程（需另裝 Playwright）
├── MANUAL-REGRESSION.md       # 手動回歸測試紀錄
├── DEPLOY.md                  # 部署說明
└── README.md
```

## 本機開發

Service Worker 與 PWA 需要透過 HTTP 開啟，直接點兩下 `index.html` 無法測試離線功能。

```bash
python -m http.server 8000
```

然後開啟 `http://localhost:8000`。

## 測試

需要 Node.js，不必安裝任何套件：

```bash
node verify-payslip.mjs
```

```bash
node verify-pension.mjs
```

```bash
node verify-ui-contract.mjs
```

```bash
node verify-features.mjs
```

`verify-pension-browser.cjs` 會開啟真的瀏覽器跑流程，需要先自行安裝 Playwright。

## 資料儲存與隱私

- 所有資料只存在使用者自己瀏覽器的 LocalStorage，不會上傳到任何伺服器。
- 清除瀏覽資料或換裝置時資料會消失，請先在記錄本用「匯出備份檔」備份。
- 本薪、其他津貼、勞退自提比例、月提繳工資、健保眷屬人數會記在這台裝置上，下次開啟自動帶入。
- 備份檔不包含上述薪資設定。

## 每年要更新的資料

以下資料寫在 `index.html`，每年需要依官方公告更新：

| 資料 | 位置 | 來源 |
|---|---|---|
| 國定假日、補班日 | `holidays`、`makeupWorkdays` | 行政院人事行政總處辦公日曆表 |
| 颱風、豪雨停班日 | `typhoonHolidays` | 各縣市政府公告 |
| 勞保、健保級距與自付額 | `insuranceTable`（2026）、`insuranceTable2027` | 勞保局、健保署 |
| 勞退月提繳分級表 | `pensionSalaryTable2026`、`pensionSalaryTable2027` | 勞保局 |

目前假日資料涵蓋 2025～2027 年。保險級距依結算區間的結束日選用年度（2027 年 1 月 1 日起用 2027 年表）；2027 年健保分級表在寫入當時尚未公告，是以現行費率 5.17% 估算，公告後需核對。勞退分級表同樣依結束日選用年度；2027 年版只把 30,300 元級改為 30,900 元。修改假日、停班日或保險級距後，`verify-ui-contract.mjs` 會因為資料雜湊不同而失敗，需要一併更新 `fixtures/ui-contract-baseline.json` 的基準值。勞退分級表則由 `verify-pension.mjs` 對照 `fixtures/pension-2026-official.json` 檢查。

## 部署

部署到 GitHub Pages 的步驟見 [DEPLOY.md](DEPLOY.md)。

## 授權

此專案為內部使用系統。
