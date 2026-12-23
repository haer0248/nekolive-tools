# 小工具-聖誕節倒數
[`https://tools.nekolive.net/xmas-countdown/`](https://tools.nekolive.net/xmas-countdown/)  

在設定頁挑樣式、調整設定，再複製「OBS 瀏覽器來源」的網址貼到 OBS，之後改設定不用換網址。  
OBS 用的頁面是 `https://tools.nekolive.net/xmas-countdown/obs.html`，畫面會自動縮放成瀏覽器來源的大小。

聖誕節當天（或平安夜到聖誕節這兩天）會改顯示「聖誕快樂！」，12/26 起自動倒數到明年。

## 用網址帶設定
不想連雲端時，把設定寫在 `obs.html` 後面。設定頁的「複製不連雲端的網址」會自動產生。

### 樣式
qs: `style`  
|參數|樣式|建議尺寸|預設|
|:----|:----|:----|:----|
|snow|雪夜|1280 × 720|✅|
|lights|聖誕燈串|1280 × 720||
|card|聖誕卡片|720 × 720||
|bar|小橫條|580 × 124||
|text|純文字|1280 × 80||

### 其他
|qs|資料|預設|
|:----|:----|:----|
|target|`day` 聖誕節、`eve` 平安夜，或日期 `YYYY-MM-DD`|`day`|
|title|標題，最多 40 個字|`距離聖誕節還有`、`距離平安夜還有`，自訂日期是 `倒數還有`|
|end|結束文字，最多 40 個字，`[y]` 會換成年份|`聖誕快樂！`，自訂日期是 `時間到！`|
|snow|下雪，`1` 開啟、`0` 關閉|只有雪夜開啟|
|transparent|`1` 背景透明|關閉，純文字固定透明|
|color、outline|純文字的文字顏色、外框顏色|`#ffffff`、`#202020`|
|font、size|純文字的字體、字體大小|`Noto Sans TC`、`50`|

自訂日期選 12/24 或 12/25 時，結束文字一樣是「聖誕快樂！」。

`obs.html?style=lights&target=eve` → 燈串樣式，倒數到平安夜

`obs.html?style=bar&transparent=1&title=聖誕節倒數` → 透明背景的小橫條，標題改成「聖誕節倒數」
