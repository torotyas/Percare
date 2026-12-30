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
| T-018 | 2026-12-29 15:01 | Android 1.1.0（versionCode 9）依 GitHub release/1.1.0 commit 48c876d 重新打包 | 自動測試 | 通過：全新 clone 執行 npm ci、npx cap sync android、check-native 14 項、gradle bundleRelease；簽署憑證 SHA-256 3A:4C:DC:16:…:93:73 與 1.0.1 及前一個 1.1.0 AAB 相同；bundletool 與 aapt 確認 versionCode 9、versionName 1.1.0、minSdk 24、targetSdk 36；15 個啟動圖示皆為新圖示 A（含 AI 標籤）；50 個 www 檔案與 commit 完全相同，設定頁含 https://torotyas.github.io/Percare/terms.html，設定頁與 AI 同意畫面含公開隱私權政策連結；未上傳 | /workspace/petcare-release-1.1.0/android/petcare-release-1.1.0-9.aab（SHA-256 4cd58078a2a8bb4bcb0d60e55b23d01b2fa2493bf3ff9124aa8c398e04bd553b）；/workspace/petcare-android-rebuild-48c876d/verification-summary.log；舊 AAB 移至 /workspace/petcare-release-1.1.0/android/old/petcare-release-1.1.0-9.aab；同資料夾的 APK 仍是舊版 | 助理 |
| T-019 | 2026-12-30 | 1.1.0 商店上架（Google Play 與 App Store） | 線上實測 | 通過：在 Google Play Console 與 App Store Connect 核對，兩邊 1.1.0 皆已上架或審核通過；詳細狀態與尚未完成的升級測試見 `RELEASES.md`「1.1.0 商店上架」。本次只核對商店狀態，不是實機測試 | 依 2026-12-30 助理查看兩邊商店後台的回報記錄 | 助理 |
| T-020 | 2026-12-30 12:10 | 1.1.0 上架與下一版決定的文件更新（未改程式） | 自動測試 | 123 通過／0 失敗 | `node --test tests/*.test.js` | 助理 |
| T-021 | 2026-12-30 12:20 | 下一版規則與設計稿（只改文件，未改程式） | 自動測試 | 123 通過／0 失敗 | `node --test tests/*.test.js`；設計稿截圖在 `/workspace/petcare-next-design/` | 助理 |
| T-022 | 2026-12-30 13:20 | 1.2.0 NV-01／NV-02／NV-03 實作 | 自動測試 | 135 通過／0 失敗（原 123＋新增 12 項；含鎖定版面守門與 Playwright 390／360 繁中回歸截圖） | `node --test tests/*.test.js`；截圖在 `/workspace/petcare-app/screenshots/next-1.2.0/`（僅繁中，見 L-05） | 助理 |
| T-023 | 2026-12-30 13:22 | 1.2.0 Vercel 預覽部署與實機 AI 備援鏈 | 線上實測 | 通過：預覽站 `https://petcare-5emcl05xh-toro-d2b5.vercel.app`（不影響正式 `petcare-ai-gold`）；`POST /api/analyze` 走 Gemini `gemini-3.5-flash-lite` HTTP 200；強制 OpenRouter 分流實測文字依序嘗試 `z-ai/glm-5.3:free`→`google/gemma-4-31b-it:free`→…（當下 429）自動降級 Groq `qwen/qwen3.8-27b` HTTP 200；影像依序嘗試 `google/gemma-4-31b-it:free`→…（未送 `glm-5.3`）降級 Groq HTTP 200；`GET /api/diagnostics` 回 405、`POST /api/diagnostics` 回 503 `storage_not_configured`（因 Supabase 免費 2 專案上限未建立專案，見 I-009） | Vercel 預覽 `dpl_2G7sWmBcT6NjVLeYqdHsuUFnuHSF`；實測腳本紀錄 | 助理 |
| T-024 | 2026-12-30 13:26 | 1.2.0 行動版 Lighthouse 檢測 | 自動測試 | 效能 66、無障礙 94、最佳實務 100、SEO 91（FCP 3.7s、LCP 11.1s、CLS 0、TBT 0ms） | `/workspace/petcare-app/screenshots/next-1.2.0/lighthouse-mobile.json` | 助理 |
| T-025 | 2026-12-30 14:02 | 1.2.0 Neon Postgres 改寫與全量自動測試 | 自動測試 | 通過：`node --test tests/*.test.js` 136/136 全過（新增 Neon 參數化寫入器、reply_email 空值轉 null、502 錯誤包裝與 `db/app_diagnostics.sql` 遷移檢查） | — |
| T-026 | 2026-12-30 14:04 | 1.2.0 Vercel 預覽 `/api/diagnostics` Neon 實寫與隔離驗證 | 線上實測 | 通過：預覽站 `https://petcare-ffus7u5uy-toro-d2b5.vercel.app` GET 405、短文 400、超長 413、實送回饋（含選填 email 與電話／晶片／信箱／Bearer／多餘 petName）200 與自動錯誤回報（含晶片／JWT／token）200；查 `petcare-diag-test` 確認 2 筆入庫、個資全過濾為 `[phone]`/`[chip]`/`[email]`/`[token]`/`token=[removed]`、無寵物欄位、`error` 列 `reply_email` 為 `null`；查 `petcare-diag-prod` 為 0 筆；查正式 1.1.0 `petcare-ai-gold.vercel.app` 未更動 | — |
