# 寵物健康護照金鑰與帳號位置

最後更新：2026-12-30（台北時間 Asia/Taipei）。

**只記位置、變數名、用途、方案與到期日。任何時候都不得把密鑰值寫進本檔、對話或畫面。**

| 名稱 | 檔案位置 | 正式環境變數 | 用途 | 方案與到期／更新 |
| --- | --- | --- | --- | --- |
| Android 上傳金鑰（keystore） | Kai 的 Google Drive（`torotyas@gmail.com`）備份檔名：`PetCare-Android簽章金鑰-勿刪.tar.gz`。本機建置時放在原生專案 `keystore/`（`petcare-upload.jks` + `keystore.properties`），已列入 `.gitignore`，不得提交。 | 本機 `keystore.properties` 的密碼欄位名僅供 Gradle 讀取，不要把值寫進文件。 | 簽署上傳 Google Play 的 AAB（套件 `tw.petcare.app`）。Play 應用程式簽署金鑰由 Google 保管；這把是上傳金鑰。 | 必須沿用同一把，遺失就無法更新。不要另產新 keystore。 |
| iOS 簽章私鑰 | Kai 的 Google Drive（`torotyas@gmail.com`）備份檔名：`PetCare-iOS簽章私鑰-勿刪`。 | Codemagic 環境群組 `ios_signing_key` 中的 Secret：`CERTIFICATE_PRIVATE_KEY`（每次建置須為同一把，才能重用 Distribution 憑證與 Profile）。 | Codemagic 以 `app-store-connect fetch-signing-files --create` 建立或取回簽章檔，再上傳 TestFlight。 | 與 Apple 憑證生命週期綁定；到期在同一套流程更新，不要另開一把導致憑證暴增。 |
| App Store Connect API 金鑰 | 只存在 Apple／Codemagic 整合，不進 git。 | Codemagic 整合名稱：`petcare_asc`（會匯出 `APP_STORE_CONNECT_*`）。GitHub Actions 備援流程若使用，變數名為 `ASC_KEY_ID`、`ASC_ISSUER_ID`、`ASC_KEY_P8`、`APPLE_TEAM_ID`（目前正式路徑是 Codemagic，不是這條）。 | 讓雲端建置上傳 TestFlight。 | App：`petcare-native`。Apple ID（數字）：`6825632492`。Bundle ID：`tw.petcare.app`。 |
| Apple Developer Program | 個人帳號（Tunkai Yao）；開發聯絡信箱 `kai.pobi666@gmail.com`。 | — | iOS 開發與上架。 | 2026-10-22 核准，效期至 2027-10-22。到期前續約。 |
| Google Play 開發人員帳戶 | 註冊於 `torotyas@gmail.com`；對外開發者聯絡信箱 `kai.pobi666@gmail.com`。開發者名稱：凱波工作室 Kaibo Studio。 | — | Android 上架與簽署。 | 正式發行權限已於 2026-11-07 通過。 |
| GitHub 原始碼 | 網頁：`torotyas/Percare`（GitHub Pages：https://torotyas.github.io/Percare/）。原生：`torotyas/petcare-native`（private）。 | Codemagic 以 GitHub 登入；`ios-v*` 標籤觸發 webhook。 | 原始碼與網頁託管、iOS 建置觸發。 | 2026-11-09 已補 webhook；之後仍要確認 deliveries。2026-11-30 實查：本 box 的 `gh` 已安裝但尚未登入，開 `ai-preventive` 分支時再請 Kai 授權登入。 |
| Codemagic | app 名稱 `petcare-native`，工作流程 `ios-testflight`。 | 見上列簽章與 API 整合。 | 雲端 macOS 建 iOS、上傳 TestFlight（`submit_to_testflight: true`；流程本身不自動送 App Store 審核）。 | 個人方案註記為每月 500 分鐘（以 Codemagic 當下方案為準）。不要擅自升級付費方案。 |
| Gemini API（1.1.0 主力 LLM） | 密鑰本體：`/home/box/secrets/kai-free-llm-api-keys/gemini-api-key.txt`（**不得讀出或轉貼值**）。說明檔：`gemini-api-key.meta.txt`。 | Proxy 環境變數：`GEMINI_API_KEY`。前端不得持有此變數。 | 1.1.0 AI 預防保健（文字＋影像）主力推論。經 Serverless Proxy 轉發。同一把金鑰會依序嘗試不同模型（各有獨立免費日額）。 | 帳號 `torotyas@gmail.com`；Google AI Studio 專案名 Gemini Project，專案 ID `gen-lang-client-0251478863`；方案 Free tier。2026-12-01 核對：預設先用 `gemini-3.5-flash-lite`（第三方整理約 15 RPM／500 RPD），額度滿了改 `gemini-3.1-flash-lite`（另約 15 RPM／500 RPD），再不行改 `gemini-2.5-flash-lite`（額度較小，約 10 RPM／20 RPD）。官方寫額度以 AI Studio 專案為準、午夜太平洋時間重置，且「不保證」數字。不要另開專案衝額度，也不要擅自開收費。 |
| OpenRouter API（1.1.0 備援 LLM） | 密鑰本體：`/home/box/secrets/kai-free-llm-api-keys/openrouter-api-key.txt`（**不得讀出或轉貼值**）。說明檔：`openrouter-api-key.meta.txt`。 | Proxy 環境變數：`OPENROUTER_API_KEY`。前端不得持有此變數。 | Gemini 失敗或額度用盡時的備援推論。只准呼叫 `:free` 模型。下一版新增模型見 D-16，沿用這把已在使用的金鑰，不新增金鑰；只放在 Vercel 伺服器端。 | 帳號 `torotyas@gmail.com`；金鑰顯示名 `Kai-OpenRouter-free`；2026-11-12 新建，說明檔載明 Expiration: none、Credit limit: USD 0。免費模型約 20 RPM、50 RPD（未儲值 $10 前）。實施時鎖定當下可用的免費多模態型號，見 `DESIGN-1.1.0.md`。不得設定會扣費的後備模型。2026-12-30：新增免費模型的額度與速率限制見 L-07。 |
| Groq API（1.1.0 第三層免費備援） | 密鑰本體：`/home/box/secrets/kai-free-llm-api-keys/groq-api-key.txt`（**不得讀出或轉貼值**）。說明檔：`groq-api-key.meta.txt`。 | Proxy 環境變數：`GROQ_API_KEY`（2026-12-01 已寫入 Vercel 專案，stdin，不進 git）。前端不得持有此變數。 | Gemini 與 OpenRouter 都失敗時的備援推論（文字＋影像）。預設模型 `qwen/qwen3.8-27b`。 | 帳號 `torotyas@gmail.com`；金鑰為既有免費金鑰，沒有新註冊。2026-11 官方整理：免費約 30 RPM、1,000 RPD、8,000 TPM、200,000 TPD（以組織為單位；以 Groq console Limits 為準）。 |
| Vercel（1.1.0 免費 Proxy／預覽託管） | 不把登入權杖寫進 repo 或本檔。專案已建立：`toro-d2b5/petcare-ai`，帳號 `torotyas-9756`，公開別名 `https://petcare-ai-gold.vercel.app`。 | 專案環境變數（不得提交）：`GEMINI_API_KEY`、`OPENROUTER_API_KEY`、`GROQ_API_KEY`、`PROXY_TEST_TOKEN`。公開前端只呼叫同網域 `/api/analyze`。可選：`PROXY_RATE_LIMIT_MAX`（IP 速率）。 | 託管 `/api/analyze` Proxy，並預覽 `ai-preventive`（不改 GitHub Pages 上的 1.0.1）。 | 使用免費 Hobby 方案。不要擅自升級付費方案。 |
| Cloudflare Workers AI（備選，尚未啟用） | 2026-12-01 再查：本 shell 沒有 `CLOUDFLARE_ACCOUNT_ID`／`CLOUDFLARE_API_TOKEN`（或 `CLOUDFLARE_AUTH_TOKEN`）；`wrangler whoami` 仍是尚未登入。程式已預留呼叫 `@cf/meta/llama-3.2-11b-vision-instruct`，有帳號與權杖才會進入備援鏈。 | 若啟用：`CLOUDFLARE_ACCOUNT_ID`、`CLOUDFLARE_API_TOKEN`。不要把值寫進本檔。 | 第四層免費雲端備援（文字＋影像）。免費額度約每日 10,000 Neurons（00:00 UTC 重置）。首次使用該模型須另送一次 `{"prompt":"agree"}` 以同意 Meta 授權，需 Kai 決定後再做，本版不會自動送出。 | 須 Kai 提供帳號 ID 與 Workers AI 權杖（或完成 `wrangler login`）才可啟用。不要擅自開付費方案。 |

| Proxy 測試權杖（強制備援層級，僅內部測試） | 密鑰本體：`/home/box/secrets/kai-free-llm-api-keys/petcare-proxy-test-token.txt`（**不得讀出或轉貼值**）。說明檔：`petcare-proxy-test-token.meta.txt`。 | Vercel：`PROXY_TEST_TOKEN`。請求還要帶相符的 `X-Petcare-Test-Token`，`X-Petcare-Force-Tier` 才會生效（`gemini`／`gemini-secondary`／`openrouter`／`groq`／`cloudflare`／`none`）。未帶或帶錯則忽略該標頭。 | 用來實測各層備援，不開放給公開前端。 | 2026-12-01 建立，無到期日。不要寫進前端或 git。 |

共用原則：

- 額度與到期日要追蹤；金鑰過期或額度用盡時，App 必須走備援，不得壞掉。本 App 核心功能不依賴付費 API。1.1.0 的 LLM 呼叫失敗時改走下一來源或本地規則。
- 第一次取得的登入存進保險庫；本檔只記位置。
- 不要另開帳號衝額度，也不要擅自購買付費方案。
- Android 更新必須重用 Drive 那份上傳金鑰備份。iOS 必須重用 Drive 那份簽章私鑰（亦即 Codemagic 的同一 `CERTIFICATE_PRIVATE_KEY`）。
- 密鑰檔、Vercel／雲端權杖與 Proxy 環境變數的值，禁止出現在 git、畫面、對話與本目錄其他文件。

- 2026-12-29：box 的 `gh` 仍未登入。box 沒有 Codemagic API token 檔或環境變數。Android 上傳金鑰沿用 `keystore/`，本次 1.1.0 AAB 簽署憑證指紋與 1.0.1 相同。

- 2026-12-29：GitHub 推送改用 Deploy Key（只記位置，不記內容）：原生 `torotyas/petcare-native` 用 `~/.ssh/deploy_petcare-native`（公鑰 `~/.ssh/deploy_petcare-native.pub`）；網頁 `torotyas/Percare` 用 `~/.ssh/deploy_percare`（公鑰 `~/.ssh/deploy_percare.pub`）。兩把都已在各 repo 的 Settings → Deploy keys 勾選 Allow write access。推送指令：`GIT_SSH_COMMAND="ssh -i <金鑰> -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new" git push ...`。不需要 `gh` 登入，也不需要 Kai 授權。

- 2026-12-30（1.2.0 NV-02，D-20）：`/api/diagnostics` 使用 Vercel 專案 `toro-d2b5/petcare-ai`（Marketplace Neon 安裝 `icfg_jZCAEUPZopLHBrAvYyQ3YbkJ`）自動注入的加密環境變數 `DATABASE_URL`（備援 `POSTGRES_URL`，另含 `DATABASE_URL_UNPOOLED`、`NEON_PROJECT_ID`）。測試庫 `petcare-diag-test`（`store_DvHaWT4KlOgvLKDT`，區域 `sin1`）僅連結 `preview` 與 `development`；正式庫 `petcare-diag-prod`（`store_8CmqmfdLonuJ1AUF`，區域 `sin1`）僅連結 `production`。所有連線字串僅存於 Vercel 伺服器端，絕不寫入前端或文件。
