# Nekolive Network 網頁小工具
https://tools.nekolive.net/

> 先聲明，這個小工具中有大量由 AI 輔助開發，但都有經過我（猫又おにぎり）一行一行檢查，確認可行並修改後上線。
> 而我打 Code 都不上註解，所以有看到註解的，沒錯，那是由 AI 輔助後產生的。大多應該都是 Claude。

網站包含了部分可用於 OBS 上或提供給創作者方便使用的工具。  
在這個小專案中，您可以開啟任一資料夾中的 `index.html` 下載後自由編輯成您想要的小工具樣式。  
小工具可以客製化時，資料夾中有 `README.md` 檔案，請閱讀後自由編輯。

技術支援：[Nekolive.net 貓咪娛樂](https://nekolive.net/)  
~~別看我的 commit，那都是亂打的~~

如果喜歡這坨小工具，可以按一顆星星或是[請我喝麥香](https://nekolive.net/haer0248) :D  
有空的時候會開台，[看看圖奇邊緣人](https://www.twitch.tv/haer0248) 😭

# 雲端儲存

1. 打開小工具，調整設定後按「儲存並套用」。
2. 複製頁面上「OBS 瀏覽器來源」的網址，貼到 OBS 的瀏覽器來源，只需要貼這一次。
3. 之後要改設定，回到同一個頁面修改，OBS 裡的畫面會自動更新。
4. 要在另一台電腦編輯同一份設定，把配對碼複製過去，按「使用其他配對碼」貼上。
5. 同一個小工具可以新增好幾個輸出，每個輸出有自己的設定和網址。
6. [雲端儲存與備份](https://tools.nekolive.net/settings/)可以一次匯出、匯入或清空所有小工具的設定。

**配對碼等同密碼，網址裡也有，請不要公開。** 不小心外流時，按「產生新的」，再更新 OBS 裡的網址。

以前把設定寫在網址裡的用法（例如 `/obs?text=...&obs=1`）照樣可以使用，不會連到雲端。

# 開發

沒有建置步驟，頁面載入的是旁邊的 `.min` 檔，改完原始檔要重新產生：

```bash
npx terser static/typing/app.js -c -m -o static/typing/app.min.js
npx clean-css-cli static/styles.css -o static/styles.min.css
```

- 新的 OBS 小工具照 `obs/index.html` 和 `static/typing/app.js` 寫，設定頁、預覽、同步、備份由 `static/shared/nk-page.js` 處理。
- `static/shared/` 的 `nk.css`、`nk-ui.js`、`theme.js` 和[離線版](https://offline-app-update.nekolive.net/)的檔案內容相同，改一邊要一起改另一邊。
- 頁面有 CSP，行內的 `<script>` 和 `onclick=""` 不會執行。
- 使用者輸入、匯入檔案和同步來的內容一律用 `textContent` 放進畫面，不用 `innerHTML`。
