# 寵物健康護照決策紀錄（DECISIONS）

建立：2026-12-29（台北時間 Asia/Taipei）。依 2026-12-15 Kai 核准的十一份文件制度。狀態只能填：**採用**／**否決**。

| 編號 | 日期 | 決定 | 理由 | 狀態 |
| --- | --- | --- | --- | --- |
| D-01 | 2026-12-07 | 1.1.0 商店版在比賽初選交件（2027-01-06）之後、Demo Day（2027-02-17）之前，於 2027 年 1 月中送 App Store 與 Google Play；交件前不改商店 | 避免商店更新影響比賽交件 | 採用（時程已被 D-02 取代） |
| D-02 | 2026-12-29 | Kai 同意現在就開始準備 1.1.0 上架，不再等到 1 月中 | 比賽已於 2026-12-07 交件，原本延後的理由已不存在；送審前仍須 Kai 確認 | 採用 |
| D-03 | 2026-12-29 13:51 | 第一次使用 AI 前顯示一次性說明，寫明資料會交給第三方 AI 服務；提供「同意並繼續」與「不使用 AI」，選擇記在 IndexedDB，設定可重新選擇；隱私權政策寫出 Google Gemini、OpenRouter、Groq | Apple 審核指南 5.1.2(i) 要求向第三方（包括第三方 AI）分享個人資料前清楚揭露並取得明確同意 | 採用 |
| D-04 | 2026-12-29 13:51 | 準備商店素材：副標題含「AI 預防保健」、前兩張截圖呈現 AI 功能、Google Play 置頂大圖加上「AI 預防保健」 | 讓商店頁面直接呈現 1.1.0 的 AI 功能；上傳前由 Kai 審閱 | 採用 |
| D-05 | 2026-12-29 13:51 | Kai 考慮在 App 圖示加上 AI 元素；先做兩個草案，不更換現用圖示 | 由 Kai 挑選後才更動 | 採用（尚未選定） |
| D-06 | 2026-12-29 | Codemagic 的 Xcode 由 `latest` 固定為 `26.6`，同時加入 UIScene | `latest` 自 2026-11-29 起是 Xcode 27.2，沒有 UIScene 的 App 會啟動閃退（上架總清單 F-10）；Apple 目前仍接受 Xcode 26 建置 | 採用（助理決定，待 Codemagic 實跑驗證） |
| D-07 | 2026-12-29 | 1.1.0 不啟用 Android R8 壓縮 | `RULES.md` 與 `FEATURES.md` 規定 1.0.2 的 R8／全螢幕不併入 1.1.0，除非 Kai 另行指定；R8 也需要實機回歸 | 採用 |
| D-08 | 2026-12-29 14:18 | Kai 選定 App 圖示草案 A（右下角「AI」徽章），並要求商店截圖「加入 AI 文字」：7 張截圖頂部品牌列下方都加上金色「✦ AI 預防保健」徽章；02 標題改為「AI 每月建議，一眼看懂」；03／04／05 副標改寫為該畫面實際有的 AI 內容（AI 本週小結、AI 健康護理記事、AI 每月建議）；06 護照 QR、07 SOS 維持原說明，靠徽章呈現 AI。三種尺寸同步重產。圖示 A 套用到 iOS、Android（含自適應前景與圓形）與網頁／PWA 圖示 | Kai 在圖示比較圖中選了草案 A，並認為商店截圖與素材要更明顯呈現 AI；不寫診斷、治療或預防疾病的宣稱 | 採用 |
| D-09 | 2026-12-29 | 推送改用每個 repo 的專屬可寫入 Deploy Key（`~/.ssh/deploy_petcare-native`、`~/.ssh/deploy_percare`），不請 Kai 做 GitHub 授權 | Kai 沒有電腦、只用手機，並指出上次已用既有方式推送成功；共用 PUBLISH-FLOW 規定如此 | 採用 |
| D-10 | 2026-12-29 | 原生 1.1.0 放在分支 `release/1.1.0`，標籤 `ios-v1.1.0` 指向該分支的 commit；不推 `main` | codemagic.yaml 只依 `ios-v*` 標籤觸發，沒有限定分支，所以不需要推 `main` | 採用 |
| D-11 | 2026-12-29 | Percare `main` 只更新 `privacy.html` 並新增 `terms.html`，讓商店有公開網址；1.1.0 網頁程式放 `ai-preventive`，不改線上 1.0.1 | GitHub Pages 由 `main` 提供；商店需要公開的隱私權政策與使用條款網址 | 採用 |
| D-12 | 2026-12-29 | App 內隱私權政策與使用條款連結指向 GitHub Pages 公開網址；設定頁底部新增兩個連結 | 商店與 App 內看到的是同一份公開文件 | 採用 |
| D-13 | 2026-12-29 14:19 | Kai 決定錯誤回報（上架總清單 C-07，依 /workspace/app-dev-playbook/ERROR-REPORTING.md）放進下一版，不放進 1.1.0 | Kai 回覆「好」；不併入已準備中的 1.1.0 | 採用 |
| D-14 | 2026-12-30 12:08 | Kai 決定使用量分析（Umami）只放在官網；App 不加使用量分析、維持不追蹤，商店隱私標籤不因此變更 | Kai 本人確認，由指揮官助理轉達；維持 App 不追蹤的承諾 | 採用 |
| D-15 | 2026-12-30 12:08 | Kai 決定做 App 內的簡單使用者回饋表單，與 D-13 的錯誤回報一起做；不使用 Formbricks 或 Chatwoot | Kai 本人確認，由指揮官助理轉達；一人公司以簡單表單即可 | 採用 |
| D-16 | 2026-12-30 12:08 | Kai 決定維持 Gemini 主力鏈；在 OpenRouter 備援層加入 z-ai/glm-5.3:free（文字）與 google/gemma-4-31b-it:free（影像）。金鑰維持只放在 Vercel 伺服器端。隱私權政策須寫明免費模型的資料使用方式：送出的資料可能被記錄或用於訓練 | Kai 本人確認，由指揮官助理轉達；Gemini 讀取飼料標示與糞便照片較可靠，另增免費備援並向使用者揭露 | 採用 |
| D-17 | 2026-12-30 12:08 | Kai 同意把 Playwright 與 Lighthouse 加入測試流程：Playwright 以 390 與 360 寬、中文與英文拍完整頁面回歸截圖 | Kai 本人確認，由指揮官助理轉達；自動完成畫面回歸與 App／速度檢查 | 採用 |
| D-18 | 2026-12-30 12:08 | Kai 同意定時檢查 https://petcare-ai-gold.vercel.app/api/analyze 與 https://torotyas.github.io/Percare/ 是否在線，異常時發出通知；Uptime Kuma 延後到有持續開機的主機再做 | Kai 本人確認，由指揮官助理轉達；Uptime Kuma 需要一直運作的伺服器 | 採用 |
| D-19 | 2026-12-30 12:12 | Kai 同意下一版三項都做：AI 備援模型（D-16）、App 內意見回饋與錯誤回報（D-15）、加入「找附近」Google 地圖按鈕；定時上線檢查先設定 | Kai 回覆「三個都做，上線檢查先設」。細部規則與設計稿仍須 Kai 核准後才寫程式 | 採用 |
| D-20 | 2026-12-30 13:57 | Kai 決定回饋與錯誤回報改用 Vercel Marketplace 建立的 Neon Postgres（免費方案 `free_v3`），建立獨立的測試庫 `petcare-diag-test`（Preview／Development）與正式庫 `petcare-diag-prod`（Production），與雲歸 SkyHome 的 Supabase 專案完全分開；取代 13:54 暫定放進 SkyHome 獨立區的方案 | Kai 回覆「改用 Vercel 開的 Neon，分開管理」；不付費、不動 SkyHome、僅伺服器端寫入 | 採用 |
| D-23 | 2026-12-30 18:26 | Kai 同意開放 Cloudflare Pages 備用站的 AI 與意見回饋：Vercel AI 伺服器 `toro-d2b5/petcare-ai` 的 CORS 白名單（lib/guard.js）只加入 `https://percare.pages.dev` 一個網址，不用萬用字元；localhost、Capacitor 與 `*.vercel.app` 的既有規則不變。已部署正式站 `dpl_ErLizPVJuak7TytK4bZK5tdC6Xfz` | 指揮官轉達 Kai 2026-12-30 18:26 同意；相似網域 `https://percare.pages.dev.evil.com`、`https://x.percare.pages.dev`、`http://percare.pages.dev` 仍被拒絕 | 採用 |
