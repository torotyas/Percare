# 寵物健康護照限制清單（LIMITS）

建立：2026-12-29（台北時間 Asia/Taipei）。

| 編號 | 限制 | 影響 | 因應方式 | 狀態 |
| --- | --- | --- | --- | --- |
| L-01 | box 的 `gh` 未登入，原生專案與網頁原始碼都不在 git 工作目錄 | 無法推送 `ai-preventive`，也無法推 `ios-v*` 標籤觸發 Codemagic | 請 Kai 授權 `gh auth login`；不繞過登入 | 有效 |
| L-02 | box 沒有 Codemagic API token，本次執行也沒有可用的瀏覽器操作 | 無法從 box 手動啟動或查看 Codemagic 建置 | 由能操作 box 瀏覽器的助理在 Codemagic 手動啟動並確認 | 有效 |
| L-03 | box 沒有 KVM，Android 模擬器以軟體模擬執行，系統服務曾停止（T-006） | 無法在模擬器完成安裝與畫面確認 | 由 Kai 或測試者在實機確認 | 有效 |
| L-04 | 助理無法在真實 iPhone／Android 手機上測試 | 啟動、通知、升級後資料保留需實機確認 | 上傳 TestFlight／內部測試後請 Kai 確認 | 有效 |
| L-05 | App 介面只有繁體中文 | 無法提供英文介面截圖 | 商店英文說明可另外準備；介面英文版未規劃 | 有效 |
| L-06 | 資料只存在裝置 IndexedDB，沒有雲端資料庫 | 換手機需用備份檔；也因此沒有帳號與雲端刪除問題 | 備份／還原功能 | 有效 |
| L-07 | OpenRouter 免費模型（ID 結尾 `:free`）的限制：每分鐘 20 次；帳號累計儲值未滿 10 美元時每天 50 次，滿 10 美元後每天 1000 次。2026-12-30 查 OpenRouter 官方 Limits 文件確認；同日查此帳號的金鑰資訊，每日上限為 50 次。每日額度是所有免費模型合計，並與 Kai 其他使用同一把金鑰的 App 共用 | 額度用完時 OpenRouter 回 429，該層備援失效，改走 Groq 或本機規則 | 超限時走下一層備援，不用付費模型；不另開帳號、不儲值。上線後觀察備援是否常因額度不足而跳過 | 已查證（2026-12-30） |
| L-08 | Neon Postgres（透過 Vercel Marketplace，方案 `free_v3` Free，免信用卡，2026-12-30 查 Vercel Billing Plans API 確認）：每個專案儲存空間 1 GB、每月運算 100 CU-hours、最高 2 CU / 8 GB RAM、最多 100 個專案（目前開 2 個：`petcare-diag-test` 與 `petcare-diag-prod`，區域 `sin1` 新加坡）。另記：原 Supabase 免費 2 專案上限已依 D-20 改用 Neon 避開，不再阻擋 | 回饋與錯誤回報為純文字小資料，1 GB 與 100 CU-hours 足夠一人公司使用；若日後超限會由 `/api/diagnostics` 回 502，不影響 App 主功能與 mailto 備援 | 僅保留白名單欄位與字數上限；正式資料不自動刪除，必要時經 Kai 確認後以 `db/app_diagnostics.sql` 內附的手動 SQL 清理（例如超過 90 天） | 已查證（2026-12-30） |
