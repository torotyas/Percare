# 寵物健康護照｜主站故障切換步驟（備用站 Cloudflare Pages）

建立：2026-12-30（台北時間）。Kai 2026-12-30 18:19 核准（經指揮官 ask-zrde4m）。

## 現況
- 主站：https://torotyas.github.io/Percare/（GitHub Pages，repo torotyas/Percare，main）
- 備用站：https://percare.pages.dev/（Cloudflare Pages 專案 `percare`，帳號 Torotyas@gmail.com，用「Continue with GitHub」torotyas 登入；Google 登入會被拒，帳號不是用 Google 建的）
- 同步：Cloudflare Workers and Pages GitHub App 只授權 torotyas/Percare；每次推 main 自動部署，無建置指令，輸出目錄為根目錄。首次部署 commit 0275ec0。
- SEO：備用站頁面的 canonical 與 og:url 都指回主站（同一份 HTML），不會被當成重複內容；sitemap 只列主站網址。
- 上線檢查 routine「寵物健康護照 上線檢查」（automation-1798603975319）監看主站與 Vercel AI 伺服器，掛掉或恢復時通知。

## 備用站能做什麼、不能做什麼
- 可以：網頁版 App 全部本機功能（資料存在使用者裝置）、介紹頁、隱私權政策、條款、商店下載連結。
- AI 分析與意見回饋（伺服器端已開放，2026-12-30 18:33）：Kai 於 2026-12-30 18:26 同意後，Vercel AI 伺服器的 CORS 白名單（lib/guard.js）已加入 https://percare.pages.dev（只加這一個網址，無萬用字元），正式部署 `dpl_ErLizPVJuak7TytK4bZK5tdC6Xfz`。從 https://percare.pages.dev 與 https://torotyas.github.io 的頁面用瀏覽器直接呼叫 https://petcare-ai-gold.vercel.app/api/analyze 都回 HTTP 200 並取得 AI 回答；/api/diagnostics 的 CORS 也允許備用站來源（見 D-23、T-036）。
- 注意（尚未解決）：1.2.0 網頁版的 AI 與意見回饋程式（js/ai-client.js、js/diagnostics.js）在網頁環境呼叫的是「同源」的 `/api/analyze`、`/api/diagnostics`。GitHub Pages 與 Cloudflare Pages 都是純靜態主機，沒有這些 API（主站 `/Percare/api/analyze` 回 404，備用站回傳首頁 HTML、POST 405），只有 Vercel 部署本身有 API。因此目前網頁版在主站與備用站都不會真的把 AI 或回饋送到 Vercel；要讓網頁版（含備用站）使用 AI 與意見回饋，需另外讓網頁版改呼叫 https://petcare-ai-gold.vercel.app（例如設定 `PC.AI_PROXY_URL`），這屬於 App 程式修改，需 Kai 同意後再做。原生 App 本來就呼叫 Vercel，不受影響。
- 注意：使用者資料存在瀏覽器的網域底下。從主站換到備用站等於換網域，舊資料不會自動出現，需用 App 內「備份／還原」搬資料。所以備用站只用在主站長時間故障時。
- 原生 iOS／Android App 不受主站故障影響（程式在 App 內）；只有隱私權政策等外部連結會打不開。

## 主站壞掉時（用手機就能做）
1. 確認真的壞了：開 https://torotyas.github.io/Percare/ 和 https://www.githubstatus.com/（GitHub Pages 狀態）。只是單一頁 404 多半是程式問題，回退 commit 即可，不用切換。
2. 確認備用站正常：開 https://percare.pages.dev/ 和 https://percare.pages.dev/about 。
3. 對外改用備用站網址：
   - Portaly、IG、Threads 等連結暫時改成 https://percare.pages.dev/about
   - 回報指揮官／Kai 目前使用備用站。
   - 商店頁的隱私權政策網址一般不用改（短時間故障審核不受影響）；若故障超過一天，再評估是否暫改成 https://percare.pages.dev/privacy.html 。
4. AI 功能：Vercel 白名單已於 2026-12-30 加入 https://percare.pages.dev，不需再改。但網頁版目前呼叫同源 `/api/...`，靜態主站與備用站都沒有這個 API（見上方注意事項），需等網頁版改為呼叫 Vercel 後，備用站的 AI 與意見回饋才會實際可用。
5. 主站恢復後：連結改回主站，記錄到 TESTLOG／LESSONS。

## 之後有自有網域時（決策 A：賣 QR 牌前才買 .com）
- 網域放 Cloudflare DNS，pet.<網域> 平時 CNAME 指 torotyas.github.io；主站壞掉時改指 percare.pages.dev（並在 Pages 專案綁定 pet.<網域>），幾分鐘生效，網址與使用者資料網域都不變。到時再更新本文件。

## 備用站自己壞掉時
- Cloudflare 後台 → Workers & Pages → percare → Deployments → 重新部署最新 main，或 Rollback 到上一個成功版本。
