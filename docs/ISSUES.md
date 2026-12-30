# 寵物健康護照問題回報表（ISSUES）

建立：2026-12-29（台北時間 Asia/Taipei）。狀態只能填：**待處理**／**處理中**／**已修好**／**改不了**。原因與預防寫在 `LESSONS.md`。

| 編號 | 回報人 | 日期（台北） | 截圖路徑 | 描述 | 狀態 | 修正版本 | 對應 LESSONS 編號 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| I-001 | 助理（準備 1.1.0 原生包時檢查） | 2026-12-29 | — | 原生專案 `www/` 仍是 1.0.1 網頁；`sync-web.sh` 沒有複製 1.1.0 用到的 `fonts/`、`img/`、`privacy.html` 與主題 CSS，而且只同步 Android | 已修好 | 1.1.0 | 26 |
| I-002 | 助理 | 2026-12-29 | — | 原生 App 從 App 內載入網頁，同源沒有 `/api/analyze`，AI 功能在原生版會呼叫失敗並退回本機規則 | 已修好 | 1.1.0 | 27 |
| I-003 | 助理 | 2026-12-29 | — | iOS：Podfile 仍是 14.0（F-03）；沒有 UIScene 設定，Codemagic `xcode: latest` 已是 27.2（F-10） | 已修好（Codemagic 實跑與實機啟動未確認，見 T-010） | 1.1.0 | 28 |
| I-004 | 先前已知（v23 截圖） | 2026-12-07 | `/workspace/petcare-theme-preview/preview-v23/vision-result-360.png` | 360 寬時飼料結果的產品名稱尾端被輸入框截掉 | 待處理 | — | — |
| I-005 | 助理 | 2026-12-29 | `/workspace/petcare-release-1.1.0/store-assets/raw/track.png` | 紀錄頁體重圖右下的標註「略為下降／建議觀察」與折線重疊 | 待處理 | — | — |
| I-006 | 助理 | 2026-12-29 | — | 公開的 GitHub Pages 隱私權政策仍是 2026-10-22 版，沒有 AI 說明；含 AI 說明的版本只在 Vercel 預覽站 | 已修好 | 1.1.0 | — |
| I-007 | 助理 | 2026-12-29 | — | 沒有使用條款頁（terms） | 已修好 | 1.1.0 | — |
| I-008 | 助理 | 2026-12-29 | — | 本機預覽伺服器測試 AI 拍照時，`/api/analyze` 回 404（本機沒有 Proxy），畫面顯示「無法自動辨識」。只影響本機測試，不影響線上或原生版 | 待處理（測試環境限制） | — | — |
| I-009 | 助理（建立 1.2.0 Supabase 專案時） | 2026-12-30 | — | Supabase 帳號 torotyas 已達免費方案 2 專案上限（現有 Skyhome 與 Skyhome-test），無法免費建立 petcare-diag-test 與 petcare-diag-prod；`/api/diagnostics` 曾暫回 503 `storage_not_configured` | 已解決 | 2026-12-30 | 依 D-20 改用 Vercel Marketplace Neon Free 建立獨立測試庫 `petcare-diag-test` 與正式庫 `petcare-diag-prod`，已實測通過（T-025、T-026） |
