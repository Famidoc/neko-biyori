# 《寵貓的日子 Neko Biyori》5 分鐘開啟跨裝置雲端同步指南

本遊戲採用 **Offline-First 離線優先**架構：不設定 Firebase 也能 100% 單機離線遊玩；只要完成以下步驟，即可用 **Google 一鍵登入**讓電腦與手機即時共用同一隻貓咪！

---

## 步驟一：建立 Firebase 專案（約 1 分鐘）
1. 前往 [Firebase Console](https://console.firebase.google.com/)，點擊「新增專案」（專案名稱可填 `neko-biyori`）。
2. 建立完成後，點擊左側「專案總覽」旁的 **⚙️（專案設定）** → 往下滑至「您的應用程式」→ 點擊 **`</>`（網頁應用程式）** 註冊 App。
3. 複製畫面上的 `firebaseConfig` 六個欄位數值。

## 步驟二：啟用 Google 一鍵登入（約 1 分鐘）
1. 左側選單進入 **Build → Authentication（驗證）** → 點擊「開始使用」。
2. 在「登入方式」中選擇 **Google** → 開啟「啟用」→ 選擇專案支援電子郵件 → 儲存。
3. 若之後部署至 GitHub Pages 或 Vercel，請記得在 Authentication → **Settings → 已授權的網域** 中新增您的正式網域（例如 `your-name.github.io` 或 `your-app.vercel.app`）。

## 步驟三：建立 Firestore 資料庫與安全規則（約 2 分鐘）
1. 左側選單進入 **Build → Firestore Database** → 點擊「建立資料庫」→ 選擇離您最近的區域（例如 `asia-east1` 台灣）→ 以正式環境或測試模式建立。
2. 切換到 **規則（Rules）** 分頁，貼上以下規則確保每位玩家只能讀寫自己的存檔：

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/petSave/{docId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }

    // 第 3 階段：貓友串門子公開小屋與訪客留言簿
    match /publicRooms/{houseCode} {
      allow read: if true;
      allow write: if request.auth != null;

      match /guestbook/{visitId} {
        allow read: if true;
        allow create: if request.auth != null;
      }
    }
  }
}
```

3. 點擊「發佈」。

## 步驟四：填入環境變數（約 1 分鐘）
- **本機開發**：將 `.env.example` 複製為 `.env.local`，填入步驟一取得的 6 個 `VITE_FIREBASE_*` 數值，重新啟動 `npm run dev` 即可。
- **Vercel 部署**：於 Vercel Project Settings → Environment Variables 填入相同的 6 個變數。
- **GitHub Pages 部署**：於 GitHub Repository → Settings → Secrets and variables → Actions → Repository secrets 新增相同的 6 個 Secret，每次推送至 `main` 分支即會自動建置發布！
