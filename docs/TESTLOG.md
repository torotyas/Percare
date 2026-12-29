# 寵物健康護照測試紀錄（TESTLOG）

建立：2026-12-29（台北時間 Asia/Taipei）。依 2026-12-15 Kai 核准的十一份文件制度。

- 種類只能填：**自動測試**／**虛擬模擬**／**線上實測**／**實機確認**。
- 確認者：**助理**／**Kai**。
- 2026-12-29 以前的測試結果記在 `RELEASES.md` 各版本段落，這裡從 T-001 開始記本次 1.1.0 商店準備。

| 編號 | 日期（台北） | 版本 | 種類 | 結果 | 證據 | 確認者 |
| --- | --- | --- | --- | --- | --- | --- |
| T-001 | 2026-12-29 13:45 | 1.1.0（v25 原始碼，修改前） | 自動測試 | 115 通過／0 失敗 | `node --test tests/*.test.js` | 助理 |
| T-002 | 2026-12-29 13:47 | 1.1.0 原生包裝（加入原生 Proxy 設定後） | 自動測試 | 118 通過／0 失敗（新增 3 項原生 Proxy 網址測試） | `tests/ai-client.test.js` | 助理 |
| T-003 | 2026-12-29 13:50 | 1.1.0 原生包裝 | 虛擬模擬 | 14 通過／0 失敗（390 寬） | `/workspace/petcare-110-release/shots-native-sim/report-390.json`、同資料夾 `*-390.png`。以打包進 Android 的 `assets/public` 載入並注入 Capacitor 橋接；AI 請求 3 次都送到 `https://petcare-ai-gold.vercel.app/api/analyze`，HTTP 200，來源 gemini；飼料 360 kcal；第 35 條原文可見 | 助理 |
| T-004 | 2026-12-29 13:50 | 1.1.0 原生包裝 | 虛擬模擬 | 14 通過／0 失敗（360 寬） | `/workspace/petcare-110-release/shots-native-sim/report-360.json`、同資料夾 `*-360.png` | 助理 |
| T-005 | 2026-12-29 13:49 | 1.1.0 原生打包設定 | 自動測試 | 14 項檢查通過／0 失敗 | `/workspace/petcare-110-release/check-native.log`（`petcare-app-native/scripts/check-native.mjs`：iOS 最低版本、UIScene、打包檔案齊全、三端版本一致、versionCode、minSdk） | 助理 |
| T-006 | 2026-12-29 13:56 | Android 1.1.0（versionCode 9） | 虛擬模擬 | 失敗：模擬器系統服務停止，App 未能安裝 | `/workspace/petcare-110-release/emulator.log`；logcat 出現 `DeadSystemException: The system died`。box 沒有 KVM，模擬器以軟體模擬執行。不是 App 本身的錯誤證據，但也沒有取得安裝成功的證據 | 助理 |
| T-007 | 2026-12-29 14:00 | 1.1.0 AI 使用前說明（同意選擇） | 自動測試 | 123 通過／0 失敗（正式版與精品草稿各一次；新增 5 項同意選擇測試） | `/workspace/petcare-110-release/test-all.log`、`test-draft.log`；`tests/ai-consent-choice-pw.test.js` | 助理 |
| T-008 | 2026-12-29 14:00 | 1.1.0 AI 使用前說明 | 虛擬模擬 | 通過：390 與 360 寬截圖檢查，按鈕完整可見、說明列出第三方 AI 服務、顯示說明期間 0 次送出 | `/workspace/petcare-110-release/shots-consent/consent-390.png`、`consent-360.png`、`consent-bottom-*.png`、`declined-checkup-*.png`、`settings-360.png` | 助理 |
| T-009 | 2026-12-29 14:03 | 1.1.0 商店截圖素材 | 線上實測 | 通過：在預覽站 v25 以範例豆豆與虛構 PawMeal 標示圖取得 AI 結果（gemini），飼料 360 kcal | `/workspace/petcare-release-1.1.0/store-assets/raw/`。注意：預覽站尚未包含本次同意說明改動（未重新部署） | 助理 |
| T-010 | 2026-12-29 | iOS 1.1.0 Codemagic → TestFlight | — | 未執行 | 原生專案不在 git，`gh` 未登入，box 沒有 Codemagic API token；未觸發任何建置 | 助理 |
| T-011 | 2026-12-29 14:30 | 1.1.0 商店截圖（加入 AI 文字後） | 虛擬模擬 | 通過：以原產生腳本 `compose_store.py` 重產 iPhone 6.9、iPad 13、Google Play 手機各 7 張，逐張以完整尺寸檢查，標題、副標與徽章無裁切、樣式一致 | `/workspace/petcare-release-1.1.0/store-assets/iphone-6.9/`、`ipad-13/`、`google-play-phone/`、`contact-sheet-iphone.png`；修改前截圖備份於 `/workspace/petcare-release-1.1.0/store-assets-before-ai-text/` | 助理 |
| T-012 | 2026-12-29 14:27 | Android 1.1.0（versionCode 9）換上圖示 A 後重新打包 | 自動測試 | 通過：AAB 與 APK 以原上傳金鑰簽署（憑證 SHA-256 3a4cdc16…c79373，與換圖示前相同）；解開 AAB 比對 5 種密度 × 一般／圓形／自適應前景共 15 個圖示，皆為新圖示 A | `/workspace/petcare-release-1.1.0/android/petcare-release-1.1.0-9.aab`（SHA-256 295825c06e99973192a24cdd692a5ea4529ad8322199fea0358be5f8c91b8152）；舊圖示與舊 AAB 備份於 `/workspace/petcare-release-1.1.0/icon-backup-1.0.1/` | 助理 |
| T-013 | 2026-12-29 14:31 | 1.1.0 正式版與精品草稿（換圖示、改截圖後） | 自動測試 | 正式版 123 通過／0 失敗；精品草稿 123 通過／0 失敗 | `/workspace/petcare-110-release/test-all-ai-text.log`、`test-draft-ai-text.log` | 助理 |
| T-014 | 2026-12-29 14:31 | 1.1.0 原生打包設定（重新同步 www 後） | 自動測試 | 14 項檢查通過／0 失敗 | `/workspace/petcare-110-release/check-native-ai-text.log`（`petcare-app-native/scripts/check-native.mjs`） | 助理 |
| T-015 | 2026-12-29 14:58 | 1.1.0 網頁（App 內隱私權政策與使用條款連結改為公開網址後） | 自動測試 | 123 通過／0 失敗 | `node --test tests/*.test.js`；`tests/ai-consent-choice-pw.test.js` 改檢查 `https://torotyas.github.io/Percare/privacy.html` | 助理 |
| T-016 | 2026-12-29 15:00 | 原生 `release/1.1.0`（commit `48c876d`）全新 clone | 自動測試 | 通過：`npm ci`、`npx cap sync ios` 成功，`node scripts/check-native.mjs` 14 項通過／0 失敗 | 依 codemagic.yaml 步驟順序在 Linux 執行（F-11）；iOS 簽章與 IPA 建置只能在 Codemagic macOS 執行 | 助理 |
| T-017 | 2026-12-29 15:01 | GitHub Pages 法務頁 | 線上實測 | 通過：https://torotyas.github.io/Percare/privacy.html HTTP 200，內容為 2026-12-29 版並含 Google Gemini、OpenRouter、Groq；https://torotyas.github.io/Percare/terms.html HTTP 200，含第 35 條獸醫聲明全文與臺灣準據法；首頁 HTTP 200，仍是 1.0.1 | curl 檢查 | 助理 |
