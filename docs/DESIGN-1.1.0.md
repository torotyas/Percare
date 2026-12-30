# 寵物健康護照 1.1.0 設計稿：AI 預防保健升級（待 Kai 核准）

最後更新：2026-11-30（台北時間 Asia/Taipei）。狀態：**草稿，待 Kai 核准；核准前不寫程式。**

同時作為「2026 法國皇家 AI for Pets 創新徵件計畫」參賽作品「PetCare 寵物健康護照 AI 預防保健版」（主題：日常 Preventive Pet Care｜預防保健）。功能範圍見 `FEATURES.md`，規則與合規紅線見 `RULES.md`，金鑰位置見 `KEYS.md`，驗收見 `TEST-CHECKLIST.md`。

## 0. 一頁總覽

| 模組 | UI 入口 | Input（送 Proxy，去識別） | Output（存或顯示） | 離線／失敗備援 |
| --- | --- | --- | --- | --- |
| 1 趨勢與早期異常預警 | 「紀錄」分頁頂部卡片＋首頁小幫手 | 物種、品種、年齡月數、7／30 天打卡與照護次數 | 綠／黃／紅照護關注、變化摘要、居家觀察建議 | 本地統計規則（標示「本地規則」） |
| 2 影像輔助紀錄 | 首頁小幫手「AI 拍照紀錄」→ 飼料標示／糞便型態 | 一張壓縮照片＋物種、體重、年齡、結紮、活動量 | 飼料：熱量、RER／DER、參考份量 → `records.kind=diet`；糞便：對應打卡選項 → `checkins` | 改手動填 |
| 3 預防保健時程顧問 | 「提醒」分頁頂部卡片＋小幫手 | 物種、品種、年齡、體重、疫苗／驅蟲／健檢日期、現有提醒 | 本月建議清單，可一鍵帶入既有提醒表單 | 本地樣板（物種×年齡層） |
| 4 看診前 AI 智慧摘要 | 既有「看診前整理」與「護照 → 就醫摘要」 | 既有 `summaryData` 去識別版＋近 90 天觀察備註 | 重點變化、異常觀察時間軸、3–5 個問獸醫的問題；可 PDF／列印／分享 | 保留事實摘要＋本地問題樣板 |
| 5 體驗範例毛孩 | ⚙️ 設定＋無毛孩空狀態 | 不送網路（本機產生） | 虛構 12 歲貴賓犬＋約 30 天紀錄，`isDemo` 標記 | 純本機 |

所有 1–4 的結果畫面頂部固定顯示第 35 條原文（§5.1）。

延伸占比說明（給提案用，由 Kai／獎金自行聲明）：1.1.0 新增 4 個 AI 模組、共用 AI 層（同意、去識別、合規過濾、備援鏈）、Serverless Proxy、本地降級規則與 Demo 資料產生器；既有 1.0.1 主要提供資料表與畫面殼。以新增模組數、新檔案與新使用流程來看可說明超過 60%；最終比例以實作後的程式行數與功能清單核對後再寫進簡報，不先編數字。

## 1. 既有架構（1.0.1，實查）

- 單頁 PWA，無打包工具：`index.html` 依序載入 `vendor/qrcode.js`、`vendor/jspdf.umd.min.js`、`js/species.js` → `db.js` → `platform.js` → `core.js` → `pets.js` → `track.js` → `care.js` → `passport.js` → `summary.js` → `sos.js` → `home.js` → `ai.js` → `boot.js`。全域命名空間 `window.PC`。
- 六個分頁：`home`、`pets`、`track`、`care`、`passport`、`sos`（`PC.VIEWS`、`PC.go`）。共用底部表單 `PC.openSheet`／`closeSheet`。
- IndexedDB `petcare` v2，stores：`meta`、`pets`、`records`、`checkins`、`reminders`、`actions`、`files`、`carelogs`。每列有 `id`、`createdAt`、`updatedAt`、`createdBy`、`updatedBy`、`deletedAt`（軟刪除）。`DB.put` 自動補欄位。
- 主要資料形狀：
  - `pets`：`{id,name,species,breed,sex,birthday,chip,notes,attributes:{neutered,size,lifestyle,...},photoFileId,careItems,templateVersion}`
  - `checkins`：`{id,petId,at(ISO),metrics:{weight,appetite(0-3),water(1-3),stool(文字選項),activity(0-3),vomit,cough,urine...},note,source?}`
  - `records`：`{id,petId,kind:'allergy'|'condition'|'vaccine'|'medication'|'visit'|'test',title,date,...}`（`vaccine` 有 `nextDate`、`clinic`）
  - `reminders`：`{id,petId,type:'vaccine'|'deworm'|'heartworm'|'med'|'checkup'|'groom'|'habitat'|'custom',title,date,every,unit,lastNotified,source?,sourceRecordId?}`
  - `carelogs`：`{id,petId,itemId,name,at,note}`；`actions`：追加紀錄（`reminder_done`、`med_given`）。
- 物種模板 `species.js`：狗／貓的打卡含體重、食慾、飲水、排便（正常／偏軟／腹瀉／偏硬／沒排便／有血）、活動力、嘔吐、咳嗽（貓另有尿團數）。`err` 為量測解析度，可直接用於本地規則避免過度解讀。
- 小幫手 `ai.js`：`PC.AI.toolsHtml()`、`PC.AI.bind()`，四顆按鈕（拍照辨識、說一句記錄、看診前整理、一句話排提醒）。看診前整理呼叫 `PC.summaryData` 與 `PC.renderVetMode`，PDF 由 `summary.js` 的 canvas＋jsPDF 繪製。
- 視覺：CSS 變數 `--pri:#2f9e8f`、`--bg:#f6faf8`、`--ok:#2f7a52`、`--warn:#d9480f`；頂欄漸層 `#8fd3c7`→`#c8ece4`；`.badge`（預設綠、`.warn` 橘、`.red` 紅）、`.when.over/.soon/.later`、`.info`（米黃提示）、`.tools` 兩欄按鈕、`.card` 圓角 18px。最大寬度 520px（手機版面）。
- 目前**沒有**自動化測試檔、沒有任何後端或 LLM 呼叫。網頁 repo 推 `main` 即部署 GitHub Pages。

## 2. 新增檔案結構（分支 `ai-preventive`）

```
index.html                 # 只多載入下列 js，順序：… summary.js → ai-safety.js → ai-client.js → ai-local.js → ai-preventive.js → demo-data.js → … home.js → ai.js → boot.js
js/ai-safety.js            # 新：第35條原文常數、免責區塊 HTML、禁語過濾、同意狀態
js/ai-client.js            # 新：呼叫 Proxy、逾時、重試、去識別 payload 組裝、短時快取
js/ai-local.js             # 新：本地降級規則（趨勢、時程樣板、問題樣板、RER/DER 計算）
js/ai-preventive.js        # 新：4 大模組的畫面與流程（sheet／卡片）
js/demo-data.js            # 新：虛構範例毛孩產生器、載入／清除
css/style.css              # 增補少量樣式：.ai-disclaimer、.lvl-green/.lvl-yellow/.lvl-red、.timeline
js/summary.js              # 小改：summaryData 可附加 ai 區塊；PDF 畫出 ai 區塊與第35條原文
js/ai.js                   # 小改：小幫手新增 2 顆按鈕（AI 拍照紀錄、AI 預防健檢）
js/track.js / care.js      # 小改：頁首插入 AI 卡片入口（不改既有圖表與表單）
js/pets.js                 # 小改：KINDS 新增 diet（飼料／飲食）紀錄種類
js/home.js                 # 小改：設定頁加「體驗範例毛孩」；APP_VERSION → 1.1.0（合併時）
sw.js                      # VER 改版，快取新 js
privacy.html               # 補可選 AI 分析說明
proxy/api/analyze.js       # 新：Vercel Serverless Function（Node 24），Gemini → OpenRouter
proxy/lib/prompts.js       # 新：各模組 system prompt 與 JSON schema
proxy/lib/guard.js         # 新：CORS 白名單、大小上限、IP 速率、輸出禁語檢查
proxy/vercel.json          # 新：函式設定（maxDuration 等）
tests/                     # 新：node:test 單元測試＋簡單 DOM 測試（見 §8）
```

`proxy/` 不放任何金鑰，只讀 `process.env`。GitHub Pages 會把 `proxy/` 原始碼當靜態檔公開，這沒有關係（無密鑰）；若不想公開也可把 `proxy/` 放在 Vercel 專案的獨立目錄並設 Root Directory。

資料表：**不升 IndexedDB 版本**。新資料放既有 store：

- `records` 新 `kind: 'diet'`（飼料／飲食）。
- AI 結果快取放 `meta`，鍵 `ai:{module}:{petId}`，值 `{at, inputHash, source:'gemini'|'openrouter'|'local', result}`，最多保留每模組每毛孩 1 筆。
- AI 同意放 `meta` 鍵 `aiConsent`：`{v:1, at, modules:['trend','vision','plan','vetbrief']}`。
- 範例毛孩：`pets.isDemo=true`；其 `checkins`／`records`／`reminders`／`carelogs` 皆帶 `isDemo:true` 與同一 `demoSet` id。
- JSON 備份仍為 `version: 2` 格式，新欄位只是物件屬性，舊版還原相容。匯出時**預設排除 `isDemo` 資料**，避免把範例混進真實備份。

## 3. 共用 AI 層

### 3.1 前端呼叫流程

```
使用者點 AI 功能
 → 未同意？顯示同意 sheet（列出要送的欄位；取消即結束）
 → 組去識別 payload（ai-client.buildPayload）
 → 有效快取（同 inputHash、24 小時內）？直接顯示
 → POST {PROXY}/api/analyze  timeout 25s
     成功 → ai-safety.sanitize(result) → 顯示＋第35條原文
     失敗／離線 → ai-local.<module>() → 顯示＋「本地規則（未使用雲端 AI）」標籤＋第35條原文
```

### 3.2 Proxy 請求／回應共用格式

請求（`Content-Type: application/json`，上限 1.5 MB，影像另以 base64 JPEG 傳）：

```json
{
  "module": "trend | vision_food | vision_stool | plan | vetbrief",
  "schema": 1,
  "locale": "zh-Hant-TW",
  "payload": { "...依模組，見 §4": "" },
  "image": { "mime": "image/jpeg", "data": "<base64，僅影像模組>" }
}
```

回應：

```json
{
  "ok": true,
  "source": "gemini | openrouter",
  "model": "gemini-3.5-flash-lite",
  "result": { "...依模組 JSON schema": "" },
  "flagged": []
}
```

失敗：`{"ok":false,"error":"quota|upstream|invalid|rate_limited|too_large","retryable":true}`。前端只要 `ok!==true` 就走本地規則，不顯示上游錯誤細節。

### 3.3 Prompt 共通原則

- 系統提示固定開頭：你是寵物照護紀錄整理助手，只做「資訊整理、照護提醒、輔助判斷或決策支持」；不得診斷、治療、治癒、預防特定疾病，不得取代獸醫，不得給藥名與劑量，不得保證結果；有疑慮一律建議諮詢合格獸醫師；紅色等級要建議盡快聯絡獸醫，而不是自行處理。
- 只根據提供的紀錄；資料不足要說不足；不得編造數值或日期。
- 一律輸出指定 JSON schema（Gemini `responseMimeType: application/json` + `responseSchema`；OpenRouter `response_format: json_schema`），繁體中文、台灣用語、每句簡短。
- 溫度低（約 0.2），輸出長度有上限，降低胡寫與額度消耗。
- Proxy 與前端各跑一次禁語檢查（§5.2）。

## 4. 四大模組詳細設計

### 4.1 AI 日常健康趨勢與早期異常預警（`module: "trend"`）

**入口**

- 「📈 紀錄」分頁：毛孩名稱卡下方新增一張卡「🩺 AI 照護關注」，按鈕「分析近 7 天／30 天」（`.seg` 切換）。尚未分析時只顯示按鈕與一句說明。
- 首頁「✨ 小幫手」新增按鈕「🧭 AI 預防健檢」：開 sheet，依序顯示趨勢結果、時程建議（4.3），作為 Demo 主入口。

**Input**

```json
{
  "pet": { "species": "dog", "breed": "貴賓", "ageMonths": 146, "sex": "公", "neutered": "已結紮", "size": "小型", "weightUnit": "kg" },
  "window": 30,
  "metricsDef": [
    { "k": "weight", "t": "num", "unit": "kg", "err": 0.1 },
    { "k": "appetite", "t": "ord", "scale": "0沒吃,1吃很少,2正常,3比平常多" },
    { "k": "water", "t": "ord", "scale": "1偏少,2正常,3偏多" },
    { "k": "stool", "t": "cat", "normal": "正常" },
    { "k": "activity", "t": "ord", "scale": "0很沒精神,1偏少,2正常,3很活潑" },
    { "k": "vomit", "t": "bool" }
  ],
  "checkins": [ { "d": "2026-11-01", "m": { "weight": 5.6, "appetite": 2, "water": 2, "stool": "正常", "activity": 2 }, "note": "早上吐一次黃水" } ],
  "care30d": { "刷牙": 12, "散步": 28 },
  "activeMeds": 1,
  "localStats": { "weightChangePct7": -1.2, "weightChangePct30": -5.4, "abnormalStoolDays7": 3, "lowAppetiteDays7": 2 }
}
```

- 不送：名字、晶片、主人資料、附件、照片。備註只送最近 30 天且截 120 字；備註中的電話／Email 樣式字串由前端遮蔽。
- `localStats` 由 `ai-local.js` 先算，讓模型和本地規則根據同一組數字，避免模型自行算錯。

**Output schema**

```json
{
  "level": "green | yellow | red",
  "headline": "近 30 天體重下降約 5%，食慾偏少 2 天",
  "changes": [ { "metric": "weight", "direction": "down", "text": "體重 5.9 → 5.6 kg（約 -5%）", "since": "2026-11-01" } ],
  "observeAtHome": [ "固定時間量體重並記錄", "留意進食量與飲水量是否持續偏少" ],
  "whenToContactVet": "若食慾持續偏少或精神變差，建議盡快聯絡獸醫師。",
  "dataSufficiency": "ok | limited | insufficient",
  "missing": [ "近 7 天沒有飲水紀錄" ]
}
```

**本地降級規則（`ai-local.trend`）**

- 資料不足：窗口內打卡少於 3 天 → `insufficient`，只提示多記錄。
- 體重（用 `err` 避免把量測誤差當變化）：30 天變化絕對值 ≥ 5% 或 7 天 ≥ 3% → 至少黃；30 天 ≥ 10% → 紅。
- 食慾 ≤1 或活動力 ≤1：近 7 天 ≥2 天 → 黃；連續 ≥2 天且同時有嘔吐或排便異常 → 紅。食慾 0（沒吃）≥ 1 天 → 黃。
- 排便非「正常」：近 7 天 ≥3 天 → 黃；出現「有血」→ 紅。
- 嘔吐近 7 天 ≥ 2 次 → 黃。
- 其他 → 綠。門檻寫成常數，測試會測規則而不是測某一筆資料。紅色時文案只寫「建議盡快聯絡獸醫師」，不寫疾病名稱。

**線框（紀錄分頁）**

```
┌────────────────────────────────────┐
│ 🩺 AI 照護關注        [7天][30天]  │
│ ┌ 第35條原文（醒目提示框）────────┐ │
│ └──────────────────────────────┘ │
│ 🟡 黃色・需要多留意                │
│ 近 30 天體重下降約 5%…            │
│ 變化：・體重 5.9→5.6 kg…          │
│ 居家觀察：・… ・…                  │
│ 何時聯絡獸醫：…                    │
│ 來源：雲端 AI／本地規則・11/30 23:10│
│ [重新分析]   [帶去看診前整理]       │
└────────────────────────────────────┘
（以下為既有圖表，不變）
```

### 4.2 AI 影像輔助紀錄（`vision_food`、`vision_stool`）

**入口**

- 首頁小幫手新按鈕「📸 AI 拍照紀錄」→ sheet 兩個大按鈕：「🥣 飼料營養標示」「💩 便便型態」。另可選「拍照」或「從相簿選」。
- 既有「📷 拍照辨識（藥袋／疫苗卡／收據）」保留不動。

**飼料 Input**

```json
{
  "pet": { "species": "dog", "ageMonths": 146, "weightKg": 5.6, "neutered": "已結紮", "activity": "low", "bodyCondition": null },
  "ask": "讀出營養標示，估算熱量與每日參考份量"
}
```

＋ `image`（壓縮後 JPEG）。

**飼料 Output schema**

```json
{
  "product": { "name": "包裝上可讀到的名稱或 null", "brandVisible": true },
  "per100g": { "kcal": 360, "protein": 24, "fat": 12, "fiber": 4, "moisture": 10 },
  "kcalSource": "label | estimated_from_macros | unreadable",
  "confidence": "high | medium | low",
  "unreadable": [ "灰分" ],
  "energy": { "rer": 0, "factor": 0, "der": 0, "gramsPerDay": 0 },
  "notes": [ "標示若有官方每日建議量，請一併參考包裝說明" ]
}
```

- RER／DER 由**前端 `ai-local.js` 計算**（RER = 70 × 體重kg^0.75；DER = RER × 係數），模型只負責讀標示，避免算錯。係數表為參考值（例：結紮成犬 1.6、未結紮成犬 1.8、高齡犬 1.4、結紮成貓 1.2、未結紮成貓 1.4、高齡貓 1.1、需減重 1.0），在畫面可手動改。
- 熱量讀不到時：用「蛋白質 3.5／脂肪 8.5／碳水 3.5 kcal/g」修正 Atwater 估算，並標「估算」。
- 不在畫面判定飼料好壞或推薦品牌；若辨識到品牌，僅照包裝原文記錄（第 34 條）。

**飼料存檔（確認後）**

`records`：`{kind:'diet', petId, title:產品名或「飼料」, date:今天, kcalPer100g, gramsPerDay, der, factor, macros, source:'ai_vision', confidence, photoFileId(可選，存入既有 files)}`。

`pets.js` 的 `KINDS` 新增 `diet:{n:'飲食／飼料',i:'🥣',fields:[title,date,kcalPer100g,gramsPerDay,notes]}`，`ORDER` 放在 `medication` 之後。看診摘要可列出「目前飼料與每日參考份量」。

**糞便 Input**

```json
{ "pet": { "species": "cat" }, "options": ["正常","偏軟","腹瀉","偏硬","沒排便","有血"] }
```

＋ `image`。

**糞便 Output schema**

```json
{
  "stoolOption": "偏軟",
  "scoreRef": 5,
  "features": [ "形狀不完整", "表面濕潤" ],
  "colorNote": "棕色（照片光線可能影響判讀）",
  "confidence": "medium",
  "suggestNote": "已記錄為偏軟。若連續多天偏軟或腹瀉，建議記下來並諮詢獸醫師。",
  "photoQuality": "ok | blurry | not_stool"
}
```

- `stoolOption` 必須是既有選項之一；不在清單或 `photoQuality≠ok` 時要求重拍或手動選。
- 確認後：若今天已有打卡則更新該筆 `metrics.stool`，否則新增一筆 `checkins`（`source:'ai_vision'`）；可勾選是否保留照片（預設不保留，省空間）。
- 不顯示疾病名稱或寄生蟲判斷；紅色訊號（如「有血」）只給「建議盡快聯絡獸醫師」。

**線框（結果 sheet）**

```
📸 便便型態｜AI 紀錄輔助
[第35條原文提示框]
[照片縮圖]
辨識結果：偏軟（參考 5/7）・信心：中
特徵：形狀不完整…
排便選項： (正常)(●偏軟)(腹瀉)(偏硬)(沒排便)(有血)   ← 可改
☐ 保留這張照片
[✓ 存到今天的紀錄]   [取消]
```

### 4.3 AI 個人化預防保健時程顧問（`module: "plan"`）

**入口**

- 「⏰ 提醒」分頁：通知說明下方新增卡片「🗓️ 本月預防保健建議」＋按鈕「產生建議」。
- 「🧭 AI 預防健檢」sheet 的第二段也會顯示。

**Input**

```json
{
  "month": "2026-12",
  "pet": { "species": "dog", "breed": "貴賓", "ageMonths": 146, "lifeStage": "senior", "weightKg": 5.6, "neutered": "已結紮", "lifestyle": null },
  "history": {
    "vaccine": [ { "title": "狂犬病", "date": "2026-03-10", "nextDate": "2027-03-10" } ],
    "deworm": [ { "date": "2026-10-05" } ],
    "heartworm": [ { "date": "2026-11-01" } ],
    "checkup": [ { "date": "2026-05-20" } ],
    "dental": { "brush30d": 12 }
  },
  "existingReminders": [ { "type": "heartworm", "title": "心絲蟲預防", "date": "2026-12-01", "every": "1", "unit": "month" } ],
  "trendLevel": "yellow"
}
```

`history` 由 `records`（vaccine／visit／test）、`actions.reminder_done`、`reminders`、`carelogs` 匯整；只送日期與標題，不送醫院名稱、費用、獸醫原話。

**Output schema**

```json
{
  "summary": "高齡小型犬：本月重點是體重追蹤與安排定期健康檢查。",
  "items": [
    {
      "id": "checkup-senior",
      "type": "checkup",
      "title": "高齡健康檢查（與獸醫討論頻率）",
      "why": "上次健檢已超過 6 個月，高齡犬常見建議較密集追蹤。",
      "suggestDate": "2026-12-15",
      "every": "6",
      "unit": "month",
      "priority": "high | normal | low",
      "alreadyCovered": false
    }
  ],
  "seniorTips": [ "家中地面防滑、留意關節與活動量變化" ]
}
```

- `type` 必須是既有 `RTYPES` 鍵：`vaccine|deworm|heartworm|med|checkup|groom|habitat|custom`。`med` 只能寫「依獸醫處方」，不得出藥名劑量。
- `alreadyCovered:true` 的項目顯示「已有提醒」，不重複建立。

**一鍵加入提醒**

每項右側「＋ 加入提醒」→ 開既有 `remForm` 等價的預填表單（或沿用 `ai.js` 一句話排提醒的預覽卡），預填 `petId,type,title,date=suggestDate,every,unit,source:'ai_plan'`。使用者按「儲存提醒」才 `save('reminders')`＋`PC.syncNotifs()`。另有「全部加入（預覽）」。

**本地降級（`ai-local.plan`）**

依物種×年齡層樣板：幼年（<12 月）、成年、高齡（犬：小中型 ≥ 8 歲、大型 ≥ 6 歲；貓 ≥ 11 歲）。檢查既有最後日期與既有提醒：例如「健檢距今 > 365 天（高齡 > 180 天）→ 建議安排」「驅蟲完成紀錄 > 90 天 → 提醒確認時程」「疫苗 `nextDate` 在 60 天內 → 列入」。非貓犬物種只給通用清單並提醒諮詢熟悉該物種的獸醫。

**線框（提醒分頁卡片）**

```
🗓️ 本月預防保健建議（12 月）
[第35條原文提示框]
高齡小型犬：本月重點是…
● 高齡健康檢查        12/15  [＋ 加入提醒]
  上次健檢已超過 6 個月…
● 心絲蟲預防           已有提醒 ✓
高齡照護小提醒：・…
來源：雲端 AI・頻率請依獸醫指示
```

### 4.4 看診前 AI 智慧摘要（`module: "vetbrief"`，升級 `summary.js`）

**入口（不新增入口，沿用）**

- 首頁小幫手「🩺 看診前整理」與「毛孩 → 📄 就醫摘要 → 護照 vet 模式」。
- 在既有事實摘要**上方**新增區塊「✨ AI 重點整理」＋按鈕「產生 AI 重點」。未產生或失敗時，下方事實摘要照舊。

**Input**

由 `PC.summaryData(p)` 去識別：移除 `晶片`、毛孩名字、醫院名稱、費用；保留物種、品種、年齡、性別、結紮、體重序列（日期＋數值）、過敏標題、用藥標題（不含劑量也可，依 Kai 決定，預設只送標題與是否進行中）、病史標題與狀態、疫苗最近日期、近 3 個月就醫原因與日期、檢驗項目名稱、每日紀錄統計與最近 15 則觀察備註（遮蔽電話／Email）、趨勢模組結果（若有）。

```json
{
  "pet": { "species": "dog", "breed": "貴賓", "ageMonths": 146, "sex": "公", "neutered": "已結紮" },
  "period": { "from": "2026-09-01", "to": "2026-11-30" },
  "weights": [ { "d": "2026-09-02", "v": 5.9 } ],
  "dailyStats": [ "食慾：正常 70、吃很少 6", "排便：正常 72、偏軟 4" ],
  "observations": [ { "d": "2026-11-20", "text": "早上吐了一次黃水" } ],
  "records": { "allergy": ["雞肉"], "medsActive": ["關節保健品"], "conditions": [ { "title": "心臟雜音", "status": "長期控制" } ], "visits": [ { "d": "2026-10-03", "reason": "年度健檢" } ], "tests": [ "血液檢查" ] },
  "trend": { "level": "yellow", "headline": "…" }
}
```

**Output schema**

```json
{
  "keyChanges": [ "近 3 個月體重 5.9 → 5.6 kg（約 -5%）", "11 月中後食慾偏少紀錄增加" ],
  "timeline": [ { "d": "2026-11-20", "text": "嘔吐一次（飼主記錄）", "tag": "observation" } ],
  "questionsForVet": [
    "體重這三個月下降約 5%，需要調整飲食或做進一步檢查嗎？",
    "以牠的年齡，健康檢查建議多久一次？",
    "最近偶爾嘔吐，在家應該觀察哪些狀況再回診？"
  ],
  "bringToVisit": [ "目前飼料包裝或照片", "近期便便照片（如有）" ]
}
```

`questionsForVet` 長度必須 3–5；不足時用本地樣板補齊。

**畫面與匯出**

- 畫面：第 35 條原文提示框 → 重點變化 → 異常觀察時間軸（`.timeline`，日期＋標籤）→ 建議詢問獸醫的問題（編號清單，可勾選要不要列印）→ 看診可攜帶 → 既有事實摘要。
- `summaryText`（分享文字）與 `pages`／`pdfBlob`（PDF）：在「基本資料」之前插入「AI 重點整理（飼主自行記錄後由 AI 協助整理）」段落與第 35 條原文。PDF 既有頁尾「不是診斷」保留。
- 「僅事實摘要」開關：讓飼主可匯出沒有 AI 段落的舊版 PDF。

**本地降級**

`keyChanges` 用體重首末與趨勢本地規則產出；`timeline` 取有備註或異常打卡的日期；`questionsForVet` 依觸發條件從問題庫挑 3–5 題（體重變化、食慾、排便、嘔吐、用藥、高齡健檢、通用一題）。

### 4.5 一鍵體驗範例毛孩（Demo）

**入口**

- ⚙️ 設定 sheet 新增大按鈕「🧪 體驗範例毛孩 <small>載入虛構 12 歲貴賓犬，可一鍵清除</small>」；已載入時改為「🧹 清除範例毛孩」。
- 「毛孩」與「首頁」無毛孩空狀態，在「＋ 新增毛孩」下方加次要按鈕「先看範例」。

**範例內容（`demo-data.js` 以今天為基準動態產生，非寫死日期）**

- 虛構狗：名字「範例・豆豆」，貴賓，公、已結紮、小型，生日 = 今天往前 12 歲 2 個月，無晶片、無照片（用物種 emoji），`isDemo:true`。
- 30 天打卡：體重由約 5.9 kg 緩降到 5.6 kg（約 -5%）並帶合理量測雜訊；最後 7 天有 2 天食慾「吃很少」、3 天排便「偏軟」、1 次嘔吐備註；其餘正常。→ 趨勢模組會得到黃色，方便示範。
- 照護打卡：刷牙約 12 次、散步多數天。
- 紀錄：疫苗（狂犬病、多合一，最近一次約 9 個月前，下次在 60–90 天內）、驅蟲約 100 天前、健檢約 7 個月前、病史一筆「心臟雜音（長期控制）」示範、過敏「雞肉」。
- 提醒：心絲蟲每月（下次在本月）。
- 可選第二隻：「範例・咪咪」高齡貓（14 歲），資料較少，用來示範「資料不足」狀態（預設不載入，Kai 可決定要不要）。

**行為**

- 載入：寫入上述各 store，`demoSet` 相同；`setCur(範例毛孩)`；toast「已載入範例，可隨時在設定清除」。重複載入不會產生兩份（先清舊範例）。
- 清除：只刪 `isDemo===true` 或 `demoSet` 相符的列，再 `PC.load()`；若目前選取是範例則切回第一隻真實毛孩。
- 範例毛孩在毛孩卡、頂欄名稱旁顯示 `.badge`「範例」。
- 匯出備份預設不含範例資料。
- 不呼叫網路；AI 模組對範例同樣走 Proxy（Demo 影片要看得到真 AI），離線時走本地規則。

## 5. 合規元件

### 5.1 第 35 條原文提示框（`PC.AISafety.disclaimerHtml()`）

```
本作品提供之資訊僅供輔助參考，不能取代獸醫師之診斷、治療或專業建議。貓犬之健康與營養需求可能因個體狀況而異，如有健康疑慮或需要調整飲食與照護方式，請諮詢合格獸醫師。
```

- 字串只定義一次（常數），測試會比對與簡章原文完全一致。
- 樣式 `.ai-disclaimer`：沿用 `.info` 版型，但字級 13.5px、深色字、左側 4px `#2f9e8f` 邊條、護照風官方通知框（不再使用醫療 emoji）放在每個 AI 結果區塊的**最上方**；不可收合。
- 出現位置：趨勢卡、影像結果 sheet、時程建議卡、AI 預防健檢 sheet、看診前 AI 重點、PDF 第一頁 AI 段落、分享文字開頭。

### 5.2 禁語與輸出過濾（`PC.AISafety.sanitize`）

- 禁用詞（擴充可設）：`診斷`、`確診`、`治療`、`治癒`、`根治`、`療效`、`處方`、`預防.{0,6}(病|症)`、`保證`、`一定會`、`不用看醫生`、`不需要就醫`、`取代獸醫`、具體藥名＋劑量樣式（如 `\d+\s*(mg|毫克|ml)`）。
- 允許的否定句（例如「不能取代獸醫師之診斷」）以白名單比對第 35 條原文與「請諮詢獸醫師」句型，不被誤殺。
- 命中時：該句改寫為中性句「這部分建議與獸醫師討論」，並在 `flagged` 記錄；若某模組命中超過 2 句，整個結果改用本地規則版。
- 疾病名稱：AI 結果中不主動出現新的疾病名稱；只有使用者自己記錄在「病史」的標題可以原樣出現在看診摘要。

### 5.3 同意畫面

第一次使用任何 AI 功能時：

```
✨ 使用 AI 分析前請確認
・按下「同意並分析」後，才會把下列去識別資料送到我們的伺服器，再交給 Google Gemini（必要時改用 OpenRouter 免費模型）分析：
  物種、品種、年齡、性別、結紮、體重與每日紀錄、照護次數、疫苗／驅蟲／健檢日期、你選的照片
・不會送出：毛孩名字、晶片號碼、你的姓名電話地址、醫院與費用
・分析結果只存在這支手機
・不使用 AI 也能正常記錄與提醒
[查看隱私權政策]  [取消]  [同意並分析]
```

同意後記錄 `meta.aiConsent`；設定頁可「撤回 AI 同意」。

## 6. Serverless Proxy 方案（實查與建議）

### 6.1 本機實查（2026-11-30 台北時間，唯讀檢查，未部署、未改遠端設定）

| 工具 | 結果 |
| --- | --- |
| `node` | 已安裝 v24.22.1；`npm` 11.21.1 |
| `gh` | 已安裝 2.103.0，**未登入**（`gh auth status`：not logged in） |
| `vercel` | 未全域安裝；`npx vercel` 可用（Vercel CLI 68.0.0）。環境中已有 Vercel 權杖，`vercel whoami` 回傳 **`torotyas-9756`（已登入）** |
| `wrangler` | 未全域安裝；`npx wrangler` 為 4.169.1。`wrangler whoami`：**未登入**（環境變數雖有 Cloudflare 相關名稱，但 CLI 判定未驗證） |
| 金鑰說明檔 | Gemini：帳號 `torotyas@gmail.com`、Free tier、專案 `gen-lang-client-0251478863`。OpenRouter：`Kai-OpenRouter-free`、無到期、Credit limit USD 0。Groq：已有，未列入本版鏈。（只讀 `.meta.txt`，未讀金鑰本體） |

### 6.2 方案比較

| 方案 | 優點 | 缺點 | 結論 |
| --- | --- | --- | --- |
| **A. Vercel Serverless Function（建議）** | CLI 已登入、免費 Hobby；同一專案可同時給 `ai-preventive` 分支預覽網址與 `/api/analyze`，評審點一個網址就能用；Node 24 原生 `fetch`；環境變數加密保存 | 需 Kai 授權建立專案與設定兩個環境變數；Hobby 有執行時間與用量上限（Prototype 量級足夠） | **採用** |
| B. Cloudflare Workers | 免費額度大、冷啟動快 | 本 box 未登入，需 Kai 先 `wrangler login`；前端仍要另找託管或用 Pages | 備選 |
| C. GitHub Pages 直接呼叫 LLM | 不用 Proxy | 金鑰會暴露在公開前端，違反規則 | **禁止** |
| D. 讓使用者自填金鑰 | 無後端 | 評審與一般使用者無法使用；體驗差 | 不採用 |

### 6.3 建議部署路徑（核准後才執行）

1. `gh` 登入（或改用 Kai 已授權的 GitHub 連線）→ 在 `torotyas/Percare` 建 `ai-preventive` 分支。
2. 用 `npx vercel` 在帳號 `torotyas-9756` 建立專案（建議名 `petcare-ai`），連 `torotyas/Percare`，Production Branch 先設 `ai-preventive`（或只用 Preview），**不動** GitHub Pages。
3. `vercel env add GEMINI_API_KEY`、`vercel env add OPENROUTER_API_KEY`（值由 Kai 現有密鑰檔讀入 CLI，不印出、不寫檔、不進 git）。
4. 部署後取得網址，例如 `https://petcare-ai.vercel.app`（實際以部署結果為準）：
   - Prototype：`/`（分支的網頁）
   - Proxy：`/api/analyze`
5. 前端常數 `PC.AI_PROXY_URL` 設為該網址（公開資訊，不是密鑰）。GitHub Pages 正式版合併後也呼叫同一 Proxy。
6. CORS 白名單：`https://torotyas.github.io`、Vercel 專案網域與其預覽網域、`http://localhost:*`、`capacitor://localhost`、`https://localhost`（原生 WebView）。

### 6.4 Proxy 環境變數清單

| 變數 | 必要 | 說明 |
| --- | --- | --- |
| `GEMINI_API_KEY` | 是 | 主力，值來自 `gemini-api-key.txt`，只放 Vercel |
| `OPENROUTER_API_KEY` | 是 | 備援，值來自 `openrouter-api-key.txt`，只放 Vercel |
| `GEMINI_MODEL` | 否 | 預設 `gemini-3.5-flash-lite` |
| `OPENROUTER_MODEL` | 否 | 預設當下可用的免費多模態 `:free` 型號（2026-11-30 查到如 `google/gemma-4-26b-a4b-it:free`、`nvidia/nemotron-3.5-super-vl:free`；實作時再查一次），或 `openrouter/free` |
| `ALLOWED_ORIGINS` | 否 | 逗號分隔 CORS 白名單，預設如上 |
| `PROXY_RATE_LIMIT_MAX` | 否 | 每 IP 每 10 分鐘請求上限，預設 20（記憶體計數，冷啟動會重置；Prototype 足夠） |

### 6.5 Proxy 行為

- 只接受 `POST /api/analyze`，`module` 必須在白名單；body ≤ 1.5 MB；影像必須 `image/jpeg|png|webp`。
- 依 `module` 從 `prompts.js` 取 system prompt 與 schema；**前端不能自帶 system prompt**（避免被濫用成通用聊天）。
- 呼叫順序：Gemini（逾時 15s）→ 失敗或 429／5xx／JSON 不符 schema → OpenRouter `:free`（逾時 15s）→ 仍失敗回 `{ok:false}`，前端走本地規則。
- 輸出先做 JSON schema 驗證與禁語檢查（§5.2）後再回傳。
- 日誌只記：時間、module、source、延遲、成功／錯誤碼。不記 payload、圖片或模型輸出全文。
- 額度：Gemini Flash-Lite 免費方案外部回報約 15 RPM／500 RPD（以 AI Studio 實際顯示為準）；OpenRouter 免費約 20 RPM／50 RPD。Demo 與評審量足夠；前端 24 小時快取再減少消耗。

## 7. UI 入口總表（不破壞既有操作流）

2026-12-01 Kai 核准底部導覽方案 C 後，底欄改為五格：首頁、紀錄、中央凸起的金色「AI 拍照」、提醒、護照。毛孩檔案改由首頁證件卡「切換／管理」進入；緊急求助改由每頁右上角紅色 SOS 印章進入。既有功能都還在，只是入口改位。

| 位置 | 既有內容（不變） | 1.1.0 新增 |
| --- | --- | --- |
| 首頁 | 證件卡、照護打卡、小幫手 | 「下一件要做的事」提示條；波比「本週小結」（7 天＋30 天體重觀察＋條款 35）；設定可再看使用介紹。小幫手：AI 預防健檢、AI 拍照紀錄；底欄中央「AI 拍照」亦開啟同一流程 |
| 首頁・設定 | 備份、還原、意見回饋 | 體驗範例毛孩／清除範例、撤回 AI 同意、再看一次使用介紹 |
| 毛孩（首頁證件卡「切換／管理」） | 檔案、健康紀錄 6 類 | 新紀錄類「飲食／飼料」；空狀態「先看範例」；範例徽章 |
| 紀錄 | 打卡、趨勢圖、最近紀錄 | 頂部「AI 照護關注」卡 |
| 提醒 | 通知說明、提醒清單 | 頂部「本月預防保健建議」卡＋一鍵加入提醒 |
| 護照／AI 結果 | QR、近 3 個月 vet 摘要 | AI 結果「帶去看診前整理」改開近 30 天一頁摘要（按鈕開啟大尺寸 QR 彈窗，列印仍含 QR）；既有 3 個月摘要仍可由護照／小幫手進入 |
| 緊急（每頁右上 SOS 印章） | 撥號、緊急卡 | 不變 |

小幫手從 4 格變 6 格（仍兩欄），新兩格放最前，以利 Demo。

## 8. 測試與驗收計畫（對應 `TEST-CHECKLIST.md`）

### 8.1 自動化（`tests/`，`node --test`，無外部依賴）

- `ai-safety`：第 35 條原文與簡章逐字一致；禁語命中改寫；白名單句不誤殺；命中過多改走本地。
- `ai-local.trend`：以產生器造多組資料測規則門檻（體重 ±3%／5%／10%、食慾、排便、有血、嘔吐、資料不足）；量測誤差 `err` 內的變化不得升級。
- `ai-local.energy`：RER／DER 公式與係數表；熱量缺漏時的估算路徑。
- `ai-local.plan`：物種×年齡層樣板；`alreadyCovered` 判斷；輸出 `type` 都在 `RTYPES`。
- `ai-client.buildPayload`：去識別（不含名字、晶片、主人、醫院、費用；備註電話／Email 遮蔽）。
- `demo-data`：載入後真實資料不變；清除只刪 `isDemo`；重複載入不重複；匯出預設不含範例。
- `proxy`：模擬 Gemini 429 → 轉 OpenRouter；兩者失敗 → `ok:false`；未知 module 拒絕；超大 body 拒絕；CORS 白名單；不得把 env 值寫進回應或日誌。
- `ui-draft`：底欄為方案 C（四個分頁＋中央 AI 拍照，無毛孩／緊急分頁）；自托管源泉圓體、不再引用 Noto Serif TC；頁首有 SOS 印章與證件卡「切換／管理」；波比為透明圖；提醒／護照／緊急頁無 emoji；內頁頁首只有頁名與副標；首頁頂部為置中標題方案 C（無大圓章、小設定、縮小 SOS、證件章在右下、疫苗區間距）；腳本含使用介紹／下一件事／每週小結／看診一頁，SW 為 `petcare-v20-1.1.0`。
- `next-action`：逾期、今日體重、近期提醒／疫苗的優先順序與導向頁。
- `weekly-summary`：一兩句觀察、禁語、近 7 天持平且近 30 天下降時必須兩段都寫、不得只說「大致維持」。
- `vet-pack`：資料最小化（無晶片／電話／完整病歷）；畫面有「給獸醫掃描」按鈕與 `print-only` QR，頁首不常駐 QR；條款 35 全文。
- 回歸：既有 `DB.importAll` 拒絕非本 App 檔、合併策略不變；`summaryData` 原有區段仍在。

### 8.2 手動／正式環境

- 分支預覽網址，手機版面（真實 iPhone／Android 瀏覽器）：同意 → 趨勢 → 影像（飼料、便便）→ 時程 → 加入提醒 → 看診摘要 → PDF；斷網重做一次確認本地降級。
- 用 Kai 的真實（或 Kai 同意的）毛孩資料跑一次，確認沒有範例時流程正常；再載入／清除範例。
- 截圖存證（含第 35 條原文可見）交給 Kai 與「獎金」。
- 合併 `main` 後在 GitHub Pages 核對 `APP_VERSION 1.1.0` 與新 `sw.js` 的 `VER`，舊資料仍在；失敗回退到 1.0.1（`RELEASES.md`）。

## 9. 時程（台北時間，核准日起算）

| 日期 | 內容 |
| --- | --- |
| 核准當天 | 開 `ai-preventive` 分支；寫 `ai-safety`、`ai-local`、`demo-data` 與測試 |
| +2–4 天 | Proxy（Vercel）與 `ai-client`；趨勢模組與時程顧問 |
| +5–8 天 | 影像模組（飼料／便便）；看診前 AI 摘要與 PDF |
| +9–11 天 | 整合、手機驗收、隱私權政策、截圖 |
| 2026-12-19 | 交付可操作 Prototype 網址＋AI 架構說明（含 I/O 表）給「獎金」 |
| 2027-01-06 17:00 | 競賽正式繳件截止（由「獎金」負責上傳） |

重度程式工作依既有慣例可交給 Kai 電腦上的 AI 處理（附交接說明）；本文件即為交接規格。

## 10. 待 Kai 決定

開工前唯一必須取得的授權：

1. **核准本設計稿、`FEATURES.md` 1.1.0 章節與 `RULES.md` 1.1.0 規則**，並同意使用本 box 已登入的 Vercel 帳號 `torotyas-9756` 建立免費專案、設定 `GEMINI_API_KEY`／`OPENROUTER_API_KEY` 兩個環境變數並部署 Proxy 與分支預覽。GitHub 方面需另外讓 `gh` 登入或提供 repo 推送權限，才能開 `ai-preventive` 分支。

可預設、Kai 有意見再改：

- 範例毛孩名稱「範例・豆豆」（12 歲貴賓）；是否加第二隻高齡貓。
- 看診摘要送模型時是否包含用藥劑量（預設不送，只送藥名標題）。
- 影像辨識後是否預設保留照片（預設不保留）。


## 視覺改版（2026-12-01）

Kai 認為僅換色不夠，要求美化、優化與質感，並明確選了「寵物護照冊」方向（含老店長波比點綴），要求設計完直接做進真實 App。先前套上的「清晰醫頁風」（Apple HIG 通用風格）已撤下，改為護照冊視覺。同日稍晚 Kai 核准草稿 C（「可以」），正式套進 `ai-preventive` 預覽：

- 海軍藍（`#1d2a4a`）燙金（`#c9a24a`）封面抬頭。Kai 於同日選了首頁頂部方案 C：標題與英文副標「PET HEALTH PASSPORT」置中，左邊小設定圖示、右邊略小的 SOS 印章，拿掉金色大圓章。內頁頁首維持左側圓章、頁名＋一行副標、右側動作鈕再接 SOS，不再疊品牌小字。
- 奶油紙張底與細點紋理；證件頁（相框、縮小後移到照片右下角的 ID VERIFIED 戳、品種／性別／生日／毛色／晶片、護照編號、「切換／管理」）；疫苗區與證件卡之間拉開間距；疫苗圓形墨戳；票根虛線卡片。
- 字體改為自托管源泉圓體 GenSenRounded2 TW（SIL OFL 1.1，授權檔 `fonts/LICENSE-GenSenRounded-OFL.txt`）：M 用於標題（`font-weight: 500` 以上）、R 用於內文，內文 16px。已取代 Noto Serif TC。
- AI 結果做成「VISA · CARE NOTE」公文頁：條款 35 原文置頂官方通知框（不可折疊、需完整可見）、綠／黃／紅墨戳關注標記、圖表手寫註記、本地規則標示保留。不得出現診斷用語。
- 底部導覽方案 C：五格海軍藍底欄、頂端金線；左為首頁、紀錄，中央為凸起的金色圓鈕「AI 拍照」（相機 SVG，開啟 AI 影像流程），右為提醒、護照。毛孩與緊急不再佔底欄名額。
- 每頁右上角固定紅色墨戳風格「SOS」印章，連到緊急頁；在緊急頁時印章改為金色作用中狀態。
- 吉祥物改為 Q 版紅貴賓「博士波比」（博士帽與眼鏡），去背透明 `img/bobby.webp`（PNG 後備），用於首頁對話框與 AI 結果。提示語非醫療宣稱。
- 底欄留白為分頁高度＋ FAB 凸出＋安全區，並以紙色遮罩避免內容從金色快門旁探出；短螢幕（高度 ≤ 820px）略為收緊證件卡與波比，讓對話框在首屏完整可見。
- 實作：`css/theme-passport.css`、`js/ui-chrome.js`、`js/core.js` 的 `hdr()`、`fonts/GenSenRounded2TW-*.woff2`、`img/bobby.webp`。功能、同意流程、第 35 條原文、本地規則標示均不變。
- Service Worker 快取：`petcare-v20-1.1.0`（使用介紹與三項新功能上預覽後）。
- 草稿驗收截圖：`/workspace/petcare-theme-preview/draft-c/`；首頁頂部 A／B／C 比較：`/workspace/petcare-theme-preview/home-header/`。預覽站截圖見 `/workspace/petcare-theme-preview/preview-v17/`（先前介面 C 為 `preview-v16/`）。
- 另兩套未採用的靜態方向稿（照護日記風、看診儀表風）仍在 `/workspace/petcare-theme-preview/v2/`；字體比較板在 `/workspace/petcare-theme-preview/font-options/`。


## 使用介紹與三項新功能（2026-12-01，已上預覽）

Kai 核准（t293u）後，把使用介紹、首頁「下一件要做的事」、波比本週小結、看診前一頁摘要從草稿移植到預覽站。

- 使用介紹：首次開啟五步說明，最後一步完整顯示條款 35；設定可再看。
- 下一件要做的事：證件卡下方一條提示，依疫苗、提醒、當日體重算出最急的一件並導向對應頁。
- 本週小結：最多兩句觀察。體重同時寫近 7 天與近 30 天（例如「近 7 天體重約持平，近 30 天下降約 6.1%」）；條款 35 全文可見；走既有 AI 備援鏈，最後一層本機規則。
- 看診前一頁摘要：從 AI 結果「帶去看診前整理」進入。頁首只放稱呼與期間；「給獸醫掃描」按鈕才打開大尺寸 QR 彈窗（可關閉）。列印版含 QR。資料最小化（條款 31–32）。
- 新增檔：`js/intro.js`、`js/next-action.js`、`js/weekly.js`、`js/vet-pack.js`。

## 打磨：依據說明、範例插圖與離線提示（2026-12-01）

Kai 指示直接做（t296u），於預覽站收尾，不合併 main、不改商店。

- 依據說明：`PC.AILocal.evidenceText` 依實際打卡計算近 N 天體重／食慾／排便／活動筆數；`sourcePhrase` 把來源寫成「雲端 AI」或「目前使用本機規則分析」。AI 趨勢、時程、看診重點與本週小結都以 `.ai-basis` 顯示「這次參考了哪些資料」。條款 35 全文不變、不可收合。
- 離線／失敗：`runModule` 失敗後改本機規則時加上 `.ai-fallback` 提示條。首頁本週小結預設 `localOnly` 只標來源、不嚇唬「雲端無法使用」。
- 範例・豆豆：`demoSet` 升為 `doudou-v2`；毛色杏色；照顧項「散步／刷牙」；疫苗、心絲蟲／驅蟲／健檢提醒、飲食與範例用藥齊全。`loadDemo` 把 `img/doudou.webp` 存進 IndexedDB 當照片；`ava()` 與證件照在沒有檔案時退回該插圖。
- Emoji：物種圖示與 `CARE_DEFAULTS`、OCR／語音／toast／設定鈕改為線條圖示或純文字。
- QR 彈窗：`.vp-qr-modal` 改 `position:fixed; z-index:6000`；`body.vpqr-open` 時隱藏並停用 `.vp-toolbar`。
- Service Worker：`petcare-v21-1.1.0`，SHELL 含 `img/doudou.webp` 與 `img/doudou.svg`。

## 精品草稿質感與互動（2026-12-01，僅 `app-draft-premium`）

Kai 核准質感升級與特色互動後，在護照主題之上另加覆寫層，不改正式 app。

- 樣式：`css/theme-premium.css`（在 `theme-passport.css` 之後載入）。色彩改為較沉的 `--navy:#161d2e`、`--gold:#b8943f`、`--paper:#f3ead8`；8pt 間距；卡片紙紋、金線內框與柔和多層陰影。標題與數字對比加強；英文副標 small-caps。方案 C 頁首標題維持約 20px（短螢幕 18px），**不可**用 28px 標題把封面撐高。
- 互動：`js/premium-ux.js`（`PC.Premium`）。疫苗完成呼叫蓋章動畫（`stamp-press`／`ink-spread`）；打卡達標對 `.bobi-img` 做 `bobi-nod` transform，不重繪圖檔；證件卡指標滑動以 `rotateY` 翻頁或 `id-bounce` 回彈；`busyHtml` 改為波比研究中（`.ai-study`、`.bobi-notes`）與文案「波比正在看紀錄…」。`prefers-reduced-motion: reduce` 時停動畫。
- SOS 長按：只作用於頁首 `.sos-stamp`（0.8 秒圓環 `.sos-hold-ring`）。印章本身保持 `position:absolute`（封面）或內頁 flex 流程的既有定位，進度環是絕對定位子元素。`#sosBig` 維持立即進入。
- 觀察與緊急卡：`js/quick-observe.js`（`PC.Observe`）、`js/sos-card.js`（`PC.SosCard`），資料規則見 `RULES.md`。
- 截圖：質感與對比 `/workspace/petcare-theme-preview/premium/`；互動 GIF `/workspace/petcare-theme-preview/premium/interactions/`；三項功能 `/workspace/petcare-theme-preview/premium/features/`。草稿 Service Worker：`petcare-v22-premium-1.1.0-feat`。
- 守門：`tests/layout-lock-pw.test.js`、`tests/cover-c-header-pw.test.js`、`tests/premium-ux.test.js`、`tests/premium-interactions-pw.test.js`、`tests/quick-observe.test.js`、`tests/sos-card.test.js`、`tests/docs-sync.test.js`。

## 預覽前打磨（2026-12-01）

- 分段切換：`js/home.js` 的 `.care-seg`／`.care-seg-btn.on`（樣式在 `css/theme-premium.css`）。預設「今日打卡」顯示 `care-grid`；「紀錄」「項目」在同區切換面板，選中後維持，直到再切換。
- 症狀觀察：`js/quick-observe.js` 的 `cardHtml` 改為 `data-obs-quick="symptom"` 加 `data-obs-open` 展開，與飲水／排便同一 `.obs-item` 結構。
- 雲端優先：`js/ai-preventive.js` 新增 `shouldUseCache`／`isCloudSource`。`fillTrend`／`fillPlan`／`fillBrief` 忽略 `source:'local'` 或 `fallback` 的快取。Proxy 仍為 Gemini → OpenRouter → Groq（`api/analyze.js`）。結果頁 `sourceLabel` 在 gemini 顯示「雲端 AI」，openrouter／groq／cloudflare 顯示「雲端 AI（備援）」。

## 下一版（2026-12-30）

- 下一版另寫設計稿，功能範圍與流程見 `FEATURES.md` 第 17、18 項及 `ROADMAP.md`「下一版」。本稿只記錄 1.1.0 的設計。
