
## 1.1.0 預覽（介面 C）— 2026-12-01

- 在護照冊視覺之上，Kai 核准並套用草稿 C：五格底欄（首頁、紀錄、中央金色「AI 拍照」、提醒、護照）、首頁證件卡「切換／管理」進入毛孩、每頁右上紅色 SOS 印章、源泉圓體 GenSenRounded2 TW（M 標題、R 內文、16px）、Q 版博士波比 `img/bobby.webp`。
- 不改變功能、同意流程、第 35 條免責原文與「本地規則（未使用雲端 AI）」標示；不得出現診斷用語。
- 尚未合併 GitHub Pages `main`、尚未送商店、尚未推 `ai-preventive`。回滾：預覽站回到此改版前的 Vercel 部署，或將主題／底欄還原為 `petcare-v15-1.1.0-passport`。
- Service Worker 快取：`petcare-v20-1.1.0`。詳細見下方「1.1.0 預覽版」、「介面 C」、「首頁頂部方案 C」與「使用介紹與三項新功能」小節。

# 寵物健康護照版本紀錄

最後更新：2026-12-30（台北時間 Asia/Taipei）。雜湊只用來核對正式環境進入檔。日期不確定就留空，不要編造。下列日期已換算為台北時間。Git 標籤：網頁 repo `torotyas/Percare` 目前沒有版號標籤；原生 repo `torotyas/petcare-native` 可查到 `ios-v1.0.1`。

目前可用版：商店 1.1.0（見文末「1.1.0 商店上架」）；網頁 GitHub Pages 1.0.1。下方各早期段落記錄的是當時狀態。

識別資料（1.0.1）：

- 網頁：`APP_VERSION` 1.0.1，Service Worker 快取名 `petcare-v11-1.0.1`，Percare commit `38bda73369de3c0371eb960394c9ebfa0f5f1c3e`（2026-11-09 21:20 台北時間寫入）。本機 1.0.1 原始碼 `sw.js` SHA-256：`510c7de266f595b3ab6d729c53384a38945e665f1e8347b852be8a274cc681c8`。
- Android：`versionName` 1.0.1，`versionCode` 8，本機進入檔 `/workspace/petcare-app-native/petcare-release-1.0.1-8.aab`，SHA-256：`5998fab2dad54ade2ff55a63d0aa01d215c58089aed1dfda4326527b74a7edd8`。上傳金鑰簽署指紋（SHA-256，僅指紋、非密鑰）：`3A:4C:DC:16:A6:FE:6B:8E:D4:0C:09:40:F7:0B:F9:61:C2:75:6B:F8:0B:2B:D2:47:CD:60:87:F5:15:C7:93:73`。
- iOS：`MARKETING_VERSION` 1.0.1，標籤 `ios-v1.0.1`（指向 commit `c6eae757379451d5c7b2094849bdfe371aedfab2`）。當時送審紀錄為 build 3（Codemagic 建置 #6）。套件 id `tw.petcare.app`，App Store Apple ID `6825632492`。

| 版本 | 日期（台北時間） | 資料夾／識別 | 進入檔 | 變更 | 回退目標 |
| --- | --- | --- | --- | --- | --- |
| 網頁初版（當時名「毛孩健康護照」） | 2026-10-20 | `torotyas/Percare` 初版 Pages | commit `d190b8e`（Pages 發布） | 靜態 PWA 上線 | — |
| 0.2.0 | 2026-10-21 18:12 | Percare `a1af665`；本機亦有對應 AAB `petcare-release-0.2.0.aab` | 同上 | 首頁、照護打卡、緊急卡、備份／還原、回饋；拿掉醫療建議 | 初版 |
| 0.2.1 | （本機有 AAB，商店精確上架日未另核到） | `petcare-release-0.2.1.aab` | 本機 AAB | 原生包 0.2.1 | 0.2.0 |
| 0.3.0 | 2026-10-22 01:06 | Percare `fd0b96c`；AAB `petcare-release-0.3.0.aab` | 同上 | 小幫手：OCR、語音、看診前整理、一句話排提醒 | 0.2.x |
| 0.3.1 | 2026-10-22 | 網頁 `d5c4165`（10:48）；原生初筆 `36ed5d1`（12:44），Android versionCode 6，AAB `petcare-release-0.3.1-6.aab`／`petcare-release-0.3.1.aab`；iOS TestFlight build 1 同日由 Kai 安裝 | 同上 | 打卡防連點、歷史刪除／清除今天、還原提醒；Capacitor Android+iOS 與 Codemagic 流程 | 0.3.0 |
| 0.3.2 | 2026-10-22 14:57 | Percare `0bbb8c4` | commit | 更名為「寵物健康護照」 | 0.3.1 |
| 0.3.3 | 2026-10-22 15:17 | Percare `12eb22c` | commit | 修正 iOS 連點／雙指縮放 | 0.3.2 |
| 0.3.4 | 2026-10-22 15:23 | Percare `cbf7385` | commit | OCR 下載前須使用者同意 | 0.3.3 |
| 1.0 | 原生設定 2026-10-22 15:27；Android 封閉測試送出 2026-10-28；iOS App Store 上架 2026-11-03 22:14；Play 正式權限 2026-11-07 | 原生 `795f40c`；Android versionCode 7，AAB `petcare-release-1.0-7.aab`；網頁內容對應 0.3.4，商店版號 1.0 | 同上 | 三端對外 1.0、iOS 最低版本 15、名稱「寵物健康護照」 | 0.3.1／0.3.4 |
| 1.0.1 | 網頁 2026-11-09 21:20；Android 商店列出更新日期 2026-11-09；iOS 送審約 2026-11-09 22:25，上架 2026-11-10 04:35；2026-11-11 確認三端皆已上線 | Percare `38bda73`；原生 `c6eae75` + 標籤 `ios-v1.0.1`；Android versionCode 8 | 見上方 1.0.1 識別資料 | 新圖示；三端顯示名稱統一為「寵物健康護照」 | 1.0 |
| 1.1.0（商店） | 2026-12-29～2026-12-30 | `torotyas/petcare-native` `release/1.1.0`；標籤 `ios-v1.1.0` | Android versionCode 9；iOS build 4 | 見文末「1.1.0 商店上架」 | 1.0.1 |

1.0.2 尚未開發、尚未發布。

### 1.1.0 預覽版（尚未取代線上 1.0.1）

日期：2026-12-01（台北時間 Asia/Taipei）。這是競賽／內部預覽，**不是** GitHub Pages `main` 或商店上架版。線上正式可用版仍是 1.0.1，回退目標也仍是 1.0.1。

- 對外名稱維持「寵物健康護照」；`APP_VERSION` 為 `1.1.0`。介面 C 套用後 Service Worker 快取為 `petcare-v16-1.1.0`（此節稍早預覽曾用 `petcare-v15-1.1.0-passport`）。
- 預覽網址：`https://petcare-ai-gold.vercel.app`（Vercel 專案 `toro-d2b5/petcare-ai`，帳號 `torotyas-9756`，部署 `dpl_2P2woaCwdri7cLNYsFuWCjvZrtgG`）。獨立部署網址可能有 Vercel 驗證，請用此正式別名。
- 新增四個 AI 模組（趨勢預警、飼料／糞便影像輔助、本月預防保健建議、看診前 AI 摘要）、體驗範例毛孩「範例・豆豆」，以及 `POST /api/analyze` 代理（Gemini 主力含第二個免費模型 → OpenRouter `:free` → Groq 免費模型 → 前端本地規則）。
- 競賽第 35 條免責原文固定出現在 AI 結果上方；第 33 條禁語前後端過濾；第一次使用需同意，只送去識別資料。
- 自動化測試：43 項全部通過。2026-12-01 稍晚以虛擬飼料標示圖與糞便樣張，在正式別名用 Playwright 390×844 走完選圖→雲端辨識→確認儲存→重新載入仍在；本月建議「加入提醒」後儲存並在重新載入後仍在。第 35 條免責在結果上方可見。
- 後續補強：飲食／飼料列表會顯示熱量與每日參考份量；雲端時程若漏標已有提醒，前端會改顯示「已有提醒」，避免重複建立。備援鏈加上 Gemini 第二模型與 Groq（既有免費金鑰，無新註冊）。
- 尚未做：推送 GitHub `ai-preventive`、合併 `main`、商店送審、1.0.2 R8／全螢幕。Cloudflare Workers AI 尚未啟用（本環境沒有帳號權杖）。

| 版本 | 日期（台北時間） | 資料夾／識別 | 進入檔 | 變更 | 回退目標 |
| --- | --- | --- | --- | --- | --- |
| 1.1.0 預覽（未上 Pages／商店） | 2026-12-01 | Vercel `petcare-ai-gold.vercel.app`；本機 `/workspace/petcare-app` | 無商店進入檔 | 四個 AI 預防保健模組、範例毛孩、Vercel Proxy | 1.0.1 |
| 1.1.0 預覽・介面 C | 2026-12-01 | 同上，SW `petcare-v16-1.1.0` | 無商店進入檔 | 導覽 C、SOS 印章、源泉圓體、博士波比；功能不變 | 1.0.1 |
| 1.1.0 預覽・首頁頂部 C | 2026-12-01 | 同上，SW `petcare-v17-1.1.0` | 無商店進入檔 | 首頁置中標題方案 C、證件章右下、疫苗區間距 | 1.0.1 |
| 1.1.0 預覽・介紹與三功能 | 2026-12-01 | 同上，SW `petcare-v20-1.1.0` | 無商店進入檔 | 使用介紹、下一件事、本週小結、看診一頁摘要 | 1.0.1 |

### 1.1.0 預覽・介面 C（2026-12-01，台北時間）

Kai 核准草稿 C（「可以」）後，把 `/workspace/petcare-mockups/app-draft/` 的介面正式套進 `/workspace/petcare-app`（1.1.0，`ai-preventive` 預覽）。這仍**不是** GitHub Pages `main` 或商店上架版，也尚未推 GitHub `ai-preventive`。線上正式可用版與回退目標仍是 1.0.1。

- 底欄五格：首頁、紀錄、中央凸起金色「AI 拍照」（相機 SVG，開啟既有 AI 影像流程）、提醒、護照。
- 毛孩檔案由首頁證件卡「切換／管理」進入；緊急由每頁右上紅色墨戳「SOS」進入（緊急頁時改金色）。
- 字體：自托管源泉圓體 GenSenRounded2 TW（OFL，`fonts/LICENSE-GenSenRounded-OFL.txt`），M 標題、R 內文、內文 16px；已取代 Noto Serif TC。
- 吉祥物：去背 Q 版紅貴賓博士波比 `img/bobby.webp`。
- 內頁 flex 頁首（左圓章、頁名＋一行副標、動作、SOS）、底欄留白與 FAB 紙色遮罩、短螢幕收緊規則。
- 條款 35 原文須在 AI 結果完整可見；輸出不得含診斷用語。
- Service Worker 快取由 `petcare-v15-1.1.0-passport` 升為 `petcare-v16-1.1.0`。
- 自動化測試：48 項全部通過（原 43 項加上 `tests/ui-draft.test.js` 的導覽、字體、SOS、無 emoji、內頁頁首）。
- 預覽網址仍為 `https://petcare-ai-gold.vercel.app`（本次部署 `dpl_8AFbyzm5CqHa48GfTt2Q4rnDc2nN`，2026-12-01 09:57 台北時間）。獨立部署網址有 Vercel 驗證，請用此正式別名。
- 預覽站截圖（Playwright，390×844 與 360×780）：`/workspace/petcare-theme-preview/preview-v16/`。`document.fonts` 確認源泉圓體 R 與 M 皆已載入；條款 35 在 AI 結果完整可見。

### 1.1.0 預覽・首頁頂部方案 C（2026-12-01，台北時間）

Kai 看過 A／B／C 三個首頁頂部草稿後選了方案 C。已套進 `/workspace/petcare-app`，並同步主草稿 `/workspace/petcare-mockups/app-draft/`。這仍**不是** GitHub Pages `main` 或商店上架版，也尚未推 GitHub `ai-preventive`。線上正式可用版與回退目標仍是 1.0.1。

- 首頁封面：標題與「PET HEALTH PASSPORT」置中，左邊小設定圖示、右邊略小的 SOS 印章；拿掉金色大圓章。內頁頁首（flex、SOS、動作鈕）不變。
- 證件照「ID VERIFIED」章縮小並移到照片右下角，不遮臉；疫苗接種紀錄與證件卡之間拉開間距。
- Service Worker 快取由 `petcare-v16-1.1.0` 升為 `petcare-v17-1.1.0`。
- 自動化測試：49 項全部通過（新增首頁頂部方案 C 回歸）。
- 預覽網址仍為 `https://petcare-ai-gold.vercel.app`（本次部署 `dpl_4X4qC9avKLNx2w187MgcXLPUZKcL`，2026-12-01 10:12 台北時間）。獨立部署網址有 Vercel 驗證，請用此正式別名。
- 預覽站截圖：`/workspace/petcare-theme-preview/preview-v17/`（首頁 390×844、360×780，以及內頁「每日紀錄」抽查）。`document.fonts` 確認源泉圓體已載入；內頁 SOS 與 flex 頁首未被改壞。



### 1.1.0 預覽・使用介紹與三項新功能（2026-12-01，台北時間）

Kai 核准（t293u）後，把使用介紹、首頁「下一件要做的事」、波比本週小結、看診前一頁摘要移植到 `/workspace/petcare-app` 並部署預覽站。這仍**不是** GitHub Pages `main` 或商店上架版，也尚未推 GitHub `ai-preventive`。線上正式可用版與回退目標仍是 1.0.1。

- 使用介紹：首次開啟五步護照風說明，最後一步完整顯示條款 35；設定可再看一次。
- 首頁證件卡下方「下一件要做的事」：依逾期、今日體重、近期提醒／疫苗挑最急的一件，點了跳到對應頁。
- 波比本週小結：一兩句觀察近 7 天食慾／排便／活動，體重同時寫近 7 天與近 30 天，避免只說「大致維持」而與較長區間矛盾；條款 35 全文可見。
- 看診前一頁摘要：從 AI 結果「帶去看診前整理」進入。頁首排版不含 QR；改以「給獸醫掃描」按鈕開啟大尺寸彈窗（可關閉、手機可掃）。列印版仍含 QR。只放必要資料（條款 31–32）。
- Service Worker 快取由 `petcare-v17-1.1.0` 升為 `petcare-v20-1.1.0`。
- 自動化測試：66 項全部通過。
- 預覽網址仍為 `https://petcare-ai-gold.vercel.app`（本次部署 `dpl_EDR65MQuNNyrBKpyYMU3siswDbZj`，2026-12-01 10:35 台北時間）。獨立部署網址有 Vercel 驗證，請用此正式別名。
- 預覽站截圖：`/workspace/petcare-theme-preview/preview-v18/`。

### 1.1.0 預覽・打磨（依據說明、範例、離線提示）（2026-12-01，台北時間）

Kai 指示直接做（t296u）。已套進 `/workspace/petcare-app`，並同步主草稿 `/workspace/petcare-mockups/app-draft/`。這仍**不是** GitHub Pages `main` 或商店上架版，也尚未推 GitHub `ai-preventive`。線上正式可用版與回退目標仍是 1.0.1。

- 清掉剩餘 pictograph emoji，改用線條圖示或純文字。
- 範例・豆豆列表與證件照改杏色貴賓插圖；體重、食慾／排便／活動、疫苗、提醒等資料齊全並標示範例。
- AI 結果與本週小結加「這次參考了哪些資料」與來源（雲端 AI 或目前使用本機規則分析）；條款 35 全文可見，無診斷語。
- 離線／AI 失敗清楚顯示本機規則提示，畫面維持可用。
- QR 彈窗會完整遮住並停用上方關閉／列印工具列。
- Service Worker 快取由 `petcare-v20-1.1.0` 升為 `petcare-v21-1.1.0`。
- 自動化測試：74 項全部通過（新增依據說明、emoji 範圍、範例完整性、QR 工具列回歸）。
- 預覽網址仍為 `https://petcare-ai-gold.vercel.app`（本次部署 `dpl_5tkDtSdv3dQXg5gvLVEGkC2JZWTJ`，2026-12-01 10:51 台北時間）。獨立部署網址有 Vercel 驗證，請用此正式別名。
- 預覽站截圖：`/workspace/petcare-theme-preview/preview-v19/`（390×844：毛孩列表、AI 結果、本週小結、離線 AI 結果、QR 彈窗；另加 360×780 AI 結果）。

### 1.1.0 預覽・短螢幕 FAB 清位（2026-12-01，台北時間）

Kai 指示修正（t297u）。已套進 `/workspace/petcare-app`，並同步主草稿 `/workspace/petcare-mockups/app-draft/`。這仍**不是** GitHub Pages `main` 或商店上架版。線上正式可用版與回退目標仍是 1.0.1。

- 捲到底時，AI 結果卡（含「變化」「居家觀察」「何時聯絡獸醫」與按鈕）、本週小結所在首頁、紀錄頁、護照長清單的最後內容必須完整露在中央 FAB 與底欄上方。
- 新增 `--fab-clear`，同時用於 `.view` 底部內距與 `html,body` 的 `scroll-padding-bottom`；長卡片加上 `scroll-margin-bottom`。`--fab-over` 略增，把 FAB 描邊與外環算進去。
- 看診一頁摘要仍蓋住底欄，不受 FAB 影響。
- Service Worker 快取由 `petcare-v21-1.1.0` 升為 `petcare-v22-1.1.0`。
- 自動化測試：75 項全部通過（含 Playwright 在 360×780 與 390×844 捲到底的 FAB 清位回歸）。
- 預覽網址仍為 `https://petcare-ai-gold.vercel.app`（本次部署 `dpl_D34ddR3Lh6eHvUCgfcc4EozvGDZy`，2026-12-01 11:06 台北時間）。獨立部署網址有 Vercel 驗證，請用此正式別名。
- 預覽站截圖：`/workspace/petcare-theme-preview/preview-v20/`（360×780：AI 結果捲到底、護照捲到底；390×844：AI 結果捲到底）。

## 精品草稿（未部署）— 2026-12-01 11:50 台北時間

- 範圍只在 `/workspace/petcare-mockups/app-draft-premium`。沒有改 `/workspace/petcare-app`、沒有部署預覽站、沒有推 `main`、沒有改商店進入檔。
- 質感升級：`css/theme-premium.css`。互動：`js/premium-ux.js`（疫苗蓋章、連續打卡波比點頭、證件卡翻頁／回彈、AI 等待改波比研究中、頁首 SOS 長按 0.8 秒；首頁「緊急求助」仍可一點進入）。新功能：`js/quick-observe.js`（快速觀察紀錄）、`js/sos-card.js`（緊急卡欄位開關；晶片號／電話預設關且不進 QR）；看診摘要加飼主「想問獸醫的問題」與本機觀察照片（照片不進 QR）。
- 修正方案 C 頁首回歸：去掉會把 SOS 拉進文件流的 `.sos-stamp{position:relative}`，封面 SOS 維持絕對定位並與設定鍵垂直置中；封面標題回到約 20px；略收證件卡間距，讓 VISA 卡回到 390×844 與 360×780 第一屏。長按進度環仍可用。
- 草稿 Service Worker：`petcare-v22-premium-1.1.0-feat`。
- 截圖：`/workspace/petcare-theme-preview/premium/`（`home.png`、`home-360.png`、`ai-result.png`、`weekly-summary.png`、`passport.png`、`reminders.png`、`compare-home.png`、`compare-ai.png`）、`premium/interactions/`、`premium/features/`。
- 自動化測試：99 項全部通過（含 `tests/layout-lock-pw.test.js` 7 項、`tests/docs-sync.test.js` 1 項，以及質感／互動／新功能測試）。
- 回滾：丟棄此草稿目錄，或以 `app-draft`（與正式 v22 同步那份）重新複製。不影響預覽站 `https://petcare-ai-gold.vercel.app`（仍為 `dpl_D34ddR3Lh6eHvUCgfcc4EozvGDZy`）。

## 1.1.0 預覽（質感版上預覽站）— 2026-12-01 12:08 台北時間

- Kai 核准（t312u）把精品草稿質感版放上預覽站。先在 `app-draft-premium` 修三處再移植到 `/workspace/petcare-app`（`ai-preventive` 1.1.0）。沒有推 `main`、沒有改商店進入檔。
- 首頁打卡區改為「今日打卡／紀錄／項目」分段切換，選中態為海軍藍底。症狀觀察改與飲水、排便相同（主文字＋展開）。
- AI 結果頁先走雲端：Gemini → OpenRouter → Groq。本機規則只作最後備援；本機或 `fallback` 快取不會挡住重試雲端。預覽站實測（範例豆豆真實打卡、去識別後送 `/api/analyze`）來源為 **Gemini**（`gemini-3.5-flash-lite`），結果頁顯示「來源：雲端 AI」。
- Service Worker 快取由 `petcare-v22-1.1.0`（回滾點）升為 `petcare-v23-1.1.0`。
- 自動化測試：104 項全部通過（含 `layout-lock-pw`、`docs-sync`、分段切換、症狀樣式、雲端快取規則）。
- 預覽網址仍為 `https://petcare-ai-gold.vercel.app`（本次部署 `dpl_3WtKH6doAGiaTZuUeDXsempkhfP8`，2026-12-01 12:08 台北時間）。獨立部署網址有 Vercel 驗證，請用此正式別名。別名已指向此部署，公開 `sw.js` 為 `petcare-v23-1.1.0`。
- 預覽站截圖：`/workspace/petcare-theme-preview/preview-v23/`（390×844 與 360×780：首頁、AI 結果（雲端來源）、觀察紀錄、看診整理、SOS 緊急卡）。
- 回滾：若需撤回，將 gold 別名指回 `dpl_D34ddR3Lh6eHvUCgfcc4EozvGDZy`（`petcare-v22-1.1.0`）。

## 1.1.0 預覽 v24 — 2026-12-07 台北時間

- 範圍在 `/workspace/petcare-app` 與 `/workspace/petcare-mockups/app-draft-premium`。沒有推 GitHub、沒有改商店進入檔、沒有改鎖定版面。
- 修正「AI 預防健檢」本月建議可能一直轉圈：客戶端 25 秒逾時涵蓋完整回應本文，到期一定結束；雲端失敗改走本機規則；趨勢與本月建議各自出結果；關閉或重開會取消進行中的請求。
- 第 33 條過濾補上「預防／避免／降低風險＋健康相關名詞（問題、感染、發炎、損傷等）」；「預防保健」與提醒名稱保留。Prompt 同步禁止這類宣稱。
- 飼料辨識：有標示熱量時優先用標示值（來源「包裝標示」）；空成分不再誤估成 350。
- 確認「給獸醫掃描」關閉 QR 時只關 QR、看診前摘要仍在，並加回歸測試。
- Service Worker 快取由 `petcare-v23-1.1.0`（回滾點 `dpl_3WtKH6doAGiaTZuUeDXsempkhfP8`）升為 `petcare-v24-1.1.0`，同日因本月建議空清單再升為 `petcare-v25-1.1.0`（見下）。
- 自動化測試：114 項全部通過（含 `layout-lock-pw`、`docs-sync`、逾時降級、第 33 條、標示熱量、QR 關閉）。
- 預覽網址仍為 `https://petcare-ai-gold.vercel.app`（本次部署 `dpl_9gwZGtxdHDQ9HpxxWxhuanUT9Ro3`）。獨立部署網址有 Vercel 驗證，請用此正式別名。公開 `sw.js` 為 `petcare-v24-1.1.0`。
- 預覽站截圖：`/workspace/petcare-theme-preview/preview-v23/vision-result.png`、`plan-result.png`（及 `-360`）。
- 回滾：若需撤回，將 gold 別名指回 `dpl_3WtKH6doAGiaTZuUeDXsempkhfP8`（`petcare-v23-1.1.0`）。

## 1.1.0 預覽 v25 — 2026-12-07 台北時間（續 v24）

- v24（`dpl_9gwZGtxdHDQ9HpxxWxhuanUT9Ro3`）實測預防健檢已不再卡住（約 9–16 秒出結果），但雲端有時回傳空的 `items`。已把 prompt 改為必須列出 3–5 項，且前端在空清單時改走本機規則。
- Service Worker 快取由 `petcare-v24-1.1.0` 升為 `petcare-v25-1.1.0`，否則已安裝 v24 的裝置會繼續用舊的前端腳本。
- 自動化測試：115 項全部通過（含 `layout-lock-pw`、`docs-sync`）。
- 預覽網址仍為 `https://petcare-ai-gold.vercel.app`（本次部署 `dpl_9Xk92Mm7Twd6yAjKcEXs26CjX51Q`）。公開 `sw.js` 為 `petcare-v25-1.1.0`。
- 回滾：若需撤回，將 gold 別名指回 `dpl_3WtKH6doAGiaTZuUeDXsempkhfP8`（`petcare-v23-1.1.0`）。

## 1.1.0 商店準備 — 2026-12-29 台北時間（尚未送審）

- Kai 同意現在開始準備上架（D-02）。沒有送出任何商店審核、沒有推 GitHub、沒有動正式資料。
- 原生專案 `/workspace/petcare-app-native` 改為打包 1.1.0 網頁（LESSONS 26、27），iOS 打包修正見 LESSONS 28。
- 版本：Android `versionName` 1.1.0、`versionCode` 9；iOS `MARKETING_VERSION` 1.1.0，build number 由 Codemagic 以 TestFlight 最新號 +1 決定。
- Android 產物：`/workspace/petcare-release-1.1.0/android/petcare-release-1.1.0-9.aab`（同檔也在 `/workspace/petcare-app-native/`），以上傳金鑰簽署，憑證 SHA-256 與 1.0.1 相同（3A:4C:…93:73）。
- 新增 AI 使用前說明與「不使用 AI」選擇（D-03）；隱私權政策更新為 2026-12-29，寫出 Google Gemini、OpenRouter、Groq。
- 測試見 TESTLOG T-001～T-010。
- 預覽站仍是 v25（`dpl_9Xk92Mm7Twd6yAjKcEXs26CjX51Q`），未部署本次網頁改動。
- 回退目標：商店仍是 1.0.1。

## 1.1.0 推上 GitHub — 2026-12-29 台北時間（尚未送審）

- 依共用 `/workspace/app-dev-playbook/PUBLISH-FLOW.md`，用每個 repo 的專屬可寫入 Deploy Key 推送；沒有請 Kai 授權，沒有用 `gh` 登入，沒有送出任何商店審核。
- 網頁 `torotyas/Percare`：
  - `main` 只新增／更新靜態法務頁：`privacy.html`（2026-12-29 版，寫出 Google Gemini、OpenRouter、Groq）與新的 `terms.html`（繁體中文使用條款）。commit `c25adfd`。線上 1.0.1 網頁其他檔案沒有改。
  - 新分支 `ai-preventive`：1.1.0 網頁原始碼、`api/`、`lib/`、`tests/`、`docs/`（十二份文件）。
- 原生 `torotyas/petcare-native`：新分支 `release/1.1.0`，commit `48c876d`；標籤 `ios-v1.1.0`（沿用既有 `ios-v1.0.1` 命名，不加 -b 序號）指向 `48c876d`。`main` 仍是 `c6eae75`（1.0.1），沒有動。
- App 內連結：AI 使用前說明的「查看隱私權政策」改為公開網址 https://torotyas.github.io/Percare/privacy.html；設定頁底部新增「隱私權政策」與「使用條款」連結（https://torotyas.github.io/Percare/terms.html）。`tests/ai-consent-choice-pw.test.js` 的連結檢查同步改為公開網址。原生 `www/` 已重新同步。
- 推送前以全新 clone 的 `release/1.1.0` 依 codemagic.yaml 順序跑 `npm ci`、`npx cap sync ios`、`node scripts/check-native.mjs`，全部通過（F-11）。
- iOS Codemagic 建置：本次只推送，尚未確認建置是否開始（見 TESTLOG）。

## 1.1.0 商店上架 — 2026-12-30 台北時間核對

- Google Play：1.1.0（versionCode 9）於 2026-12-29 16:35（台北時間）發布，100% 推出；同時更新商店頁與資料安全表單。資料安全表單內容：健康資訊與照片，只做暫時處理，會分享給第三方 AI，使用者可選擇不用，傳輸加密。
- App Store：1.1.0（build 4）於 2026-12-29 16:27（台北時間）送審；2026-12-30 已審核通過、可供發佈（Approved / Ready for Distribution），設定為自動上架。
- App Store 隱私權標籤已發佈：健康與照片，用於 App 功能，不連結使用者身分，不追蹤。
- 舊的 6.1 吋 iPhone 截圖已刪除，改用新的 6.9 吋截圖。
- 網頁 GitHub Pages 仍是 1.0.1（最後紀錄 T-017）。
- 後續回退目標：1.0.1。
- 核對紀錄：T-019。
- 待辦：
  - Apple 年齡分級新增兩題：分享位置＝否，交友與感情＝無。等建立下一個版本時填寫，期限 2027-01-15。
  - Android 實機從 1.0.1 升級到 1.1.0、確認舊資料保留：尚未執行。

## 1.2.0 預覽草稿（未推送／未送審）— 2026-12-30

- 狀態：**本地預覽驗收中**（尚未推送 GitHub、未打標籤、未觸發商店建置、未送審）。
- 版本號：網頁 `APP_VERSION` 1.2.0、Service Worker `petcare-v26-1.2.0`；Android `versionName` 1.2.0、`versionCode` 10；iOS `MARKETING_VERSION` 1.2.0、`CURRENT_PROJECT_VERSION` 5（Codemagic 建置時仍自動 +1）。
- 變更項目：
  - NV-01：OpenRouter 備援分流（文字優先 `z-ai/glm-5.3:free`，影像優先 `google/gemma-4-31b-it:free`，影像不送純文字模型）。
  - NV-02：設定頁「意見回饋」改開 App 內表單（5～1000 字必填、email 選填）、自動錯誤回報、三層個資過濾（含 15 位晶片與電話）、Vercel `/api/diagnostics` 與 Neon Postgres 免費方案（D-20，新加坡 `sin1`，測試庫 `petcare-diag-test`／正式庫 `petcare-diag-prod` 分開，遷移檔 `db/app_diagnostics.sql`，RLS 開啟）。
  - NV-03：首頁與緊急就醫頁新增「附近動物醫院」「寵物友善地點」Google 地圖搜尋按鈕（不讀取位置）。
  - 本地 `privacy.html` 已依 `PRIVACY-DRAFT-next.md` 更新（尚未部署至 GitHub Pages）。
- Vercel 預覽網址：`https://petcare-ffus7u5uy-toro-d2b5.vercel.app`（正式別名 `petcare-ai-gold.vercel.app` 未更動）。
- 測試紀錄：T-022（135/135 自動＋Playwright 回歸）、T-023（預覽＋真資料 AI 備援）、T-024（Lighthouse）、T-025（136/136 自動測試含 Neon）、T-026（預覽 `/api/diagnostics` Neon 實寫與測試／正式隔離驗證）。
- 上架前待辦：部署 `privacy.html` 至 GitHub Pages；更新兩家商店隱私欄位（加填電子郵件地址與診斷）；補填 Apple 年齡分級兩新題（分享位置＝否、交友與感情＝無，期限 2027-01-15）；依 PUBLISH-FLOW 推送與送審。


## Vercel AI 伺服器：備用站 CORS 白名單 — 2026-12-30 18:33 台北時間

- 依 Kai 2026-12-30 18:26 同意（D-23）：`lib/guard.js` 白名單加入 `https://percare.pages.dev`（只加這一個網址）。
- 部署來源：目前正式部署 `dpl_DhaWSkEskVxAbvrjeVZRDfgEe3qu`（1.2.0 伺服器，`next/1.2.0` `47eb27b`）的原始碼，只改 `lib/guard.js` 與測試；網頁檔案未變。
- 預覽：`dpl_EfyKmHD7TAoBfpEzHXjFvs4RVkyu`（`https://petcare-p1btmxijc-toro-d2b5.vercel.app`）。
- 正式：`dpl_ErLizPVJuak7TytK4bZK5tdC6Xfz`（`https://petcare-kz1pdby8y-toro-d2b5.vercel.app`，別名 `https://petcare-ai-gold.vercel.app`）。
- 回退目標：`dpl_DhaWSkEskVxAbvrjeVZRDfgEe3qu`（`https://petcare-a8x3jq28h-toro-d2b5.vercel.app`）。
- 測試紀錄：T-036。
