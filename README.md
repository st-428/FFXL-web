# FFXL 全國腰旗美式足球聯盟

採用 React 18、TypeScript、Tailwind CSS、Lucide React 及 React Router 的靜態賽事網站。網站以 `HashRouter` 提供可分享的子頁，Vite 產物和 JSON／PNG 一律以相對路徑載入。後端只在本地同步 Instagram，GitHub Pages 不需要伺服器或權杖。

## 1. 專案結構

```text
.
├── .env.example
├── .gitignore
├── .github/workflows/deploy.yml
├── docker-compose.yml
├── README.md
├── backend/
│   ├── Dockerfile
│   ├── crontab
│   ├── scripts/
│   │   ├── entrypoint.py
│   │   ├── git_credential.py
│   │   └── sync_ig.py
│   └── tests/test_sync_ig.py
├── frontend/
│   ├── .dockerignore
│   ├── Dockerfile
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   ├── postcss.config.cjs
│   ├── tailwind.config.cjs
│   ├── tsconfig.json
│   ├── vite.config.ts
│   ├── public/
│   │   ├── data/
│   │   │   ├── overview.json
│   │   │   ├── ig_feed.json
│   │   │   ├── schedule.json
│   │   │   ├── leaders.json
│   │   │   ├── standings.json
│   │   │   └── teams.json
│   │   └── images/
│   │       ├── league-logo.png
│   │       ├── hero-banner.png
│   │       ├── teams/.gitkeep
│   │       ├── players/.gitkeep
│   │       └── ig/.gitkeep
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       ├── Overview.tsx
│       ├── pages.tsx
│       ├── components.tsx
│       ├── league.ts
│       ├── styles.css
│       └── types/league.ts
└── tools/
    ├── generate_mock.py
    └── generate_brand_art.py
```

## 2. 開發與建置

需要 Docker Compose v2.24+。只開發前端時不需要 `.env`。

```sh
docker compose up --build frontend
docker compose run --rm frontend sh -c "npm ci && npm run build"
```

開啟 `http://localhost:5173/`。也可在 `frontend/` 使用 Node.js 24 執行 `npm ci`、`npm run dev` 或 `npm run build`。輸出位於 `frontend/dist/`。兩個容器以 bind mount 共用同一份 `frontend/public/`，前端有獨立的依賴 volume，憑證狀態只存在後端的 `ig_state` volume。

## 3. GitHub Pages

1. 將專案提交到 GitHub 儲存庫的 `main` 分支，在 **Settings → Pages → Build and deployment** 將來源選為 **GitHub Actions**。
2. 在 **Settings → Secrets and variables → Actions → Variables** 設定實際的 `VITE_INSTAGRAM_URL`、`VITE_YOUTUBE_URL`（HTTPS 官方連結）。本地開發則可在根目錄 `.env` 設定。未填的社群按鈕會顯示待公布。
3. 推送 `main` 或手動執行 `Deploy FFXL to GitHub Pages`。可直接分享如 `https://<owner>.github.io/<repo>/#/teams/wolves` 的網址。

## 4. 資料與圖片

網站已附有兩分區各 4 隊、24 位球員、7 週 28 場賽程，以及每隊兩季的歷史戰績。Mock 貼文的外部連結暫指向 Instagram 首頁；完成實際同步後會使用原貼文網址。可用 `python3 tools/generate_mock.py` 重建全部示範 JSON；此命令也會覆蓋 IG 的示範資料檔，請勿對正式快取執行。

將正式紋章、主視覺、隊徽與球員照放入 `frontend/public/images/`：

| 用途 | 相對於網站根目錄的路徑 |
| --- | --- |
| 聯盟 Logo | `./images/league-logo.png` |
| 主視覺 | `./images/hero-banner.png` |
| 隊徽 | `./images/teams/{team_id}.png` |
| 球員照 | `./images/players/{player_id}.png` |
| IG 縮圖 | `./images/ig/{post_id}.png`（由後端管理） |

缺圖時網站會顯示紋章、足球場線條、球員剪影或編號佔位圖。更換賽季時同步維護隊伍、排行榜與戰績；首頁以 `schedule.json` 的開賽時間即時計算未來三場（臺灣時間），`overview.json` 的 `upcoming` 是發佈時快照。

## 5. Instagram 本地自動同步

1. 使用 Meta 的 **Instagram API with Instagram Login**、專業帳號（Business 或 Creator）及有讀取媒體權限的 Instagram 長效權杖（一般需要 `instagram_business_basic`）。`IG_USER_ID` 是該權杖所屬的數字 IG ID；`IG_API_VERSION` 選用 App 可用版本。這條管線使用 `graph.instagram.com`；以 Facebook Login 取得的權杖使用不同的端點與生命週期。
2. `cp .env.example .env` 後設定 `IG_USER_ID`、`IG_ACCESS_TOKEN`、`IG_TOKEN_ISSUED_AT`（該 60 天權杖的 UTC 核發日期）、`GITHUB_PUSH_TOKEN`（對此儲存庫有 Contents 寫入權限的 GitHub PAT）。設定 Git 遠端為 `https://github.com/<owner>/<repo>.git`，本機先檢出 `main` 並提交專案。GitHub 分支規則必須允許該身分推送。自訂 `GIT_BRANCH` 時也應更新 Pages 工作流程的觸發分支。
3. 先手動執行同步，再啟動 cron：

   ```sh
   docker compose run --rm --build backend sync
   docker compose --profile automation up -d --build backend
   docker compose logs -f backend
   ```

`backend/crontab` 使用 UTC，每兩小時第 17 分同步；第 47 分重試先前提交成功但尚未推送的 commit。即使貼文未變，超過 45 天的長效權杖仍會獨立嘗試續期；Meta 回傳的新權杖及效期只儲存於 `ig_state`。如權杖已過期，重新取得長效權杖、更新 `.env` 和核發日期後重建後端容器。清除 volume 會失去本地續期狀態。

同步只提交 IG JSON 和 IG PNG；保留交集內已快取的 PNG，移除最新名單以外的 PNG。沒有新貼文時不下載圖片、不執行 Git。若遠端超前，先在本機整合遠端變更；如因此重新產生了同步 commit，可在確認歷史後手動 `git push`，並用 `docker compose run --rm backend push-pending` 檢查待推送狀態。待推送紀錄若已被 rebase 取代，確認更新已部署後可移除 `ig_state` 中的 `pending-push.json`。

## 6. 驗證

前端：`cd frontend && npm ci && npm run build`。

後端（需 `requests`、`Pillow` 和 `git`）：`python3 -m unittest discover -s backend/tests -v`。測試以模擬的 Meta 回應和暫存的本地 Git 遠端執行。
