# 小工具-聖誕節倒數計時（多款樣式）可設定資料
[`https://tools.nekolive.net/xmas-countdown`](https://tools.nekolive.net/xmas-countdown)  

建議直接到上方網址挑樣式、調整設定，再複製網址貼到 OBS 瀏覽器來源。  
OBS 用的網址是 `https://tools.nekolive.net/xmas-countdown/obs.html`，畫面會自動縮放成瀏覽器來源的大小。

聖誕節當天（或平安夜到聖誕節這兩天）會改顯示「聖誕快樂！」，12/26 之後自動倒數到明年。

## 樣式
qs: `style`  
|參數|樣式|建議尺寸|預設|
|:----|:----|:----|:----|
|snow|雪夜|1280 × 720|✅|
|lights|聖誕燈串|1280 × 720||
|card|聖誕卡片|720 × 720||
|bar|小橫條|580 × 124||

## 倒數到
qs: `target`  
|參數|資料|預設|
|:----|:----|:----|
|day|聖誕節 12/25|✅|
|eve|平安夜 12/24||
|YYYY-MM-DD|自訂日期，例如 `2027-01-01`||

## 標題
qs: `title`  
預設：`距離聖誕節還有`（平安夜為 `距離平安夜還有`，自訂日期為 `倒數還有`）  
備註：最多 40 個字。

## 下雪
qs: `snow`  
|參數|資料|
|:----|:----|
|1|開啟|
|0|關閉|

預設：雪夜開啟，其他樣式關閉。

## 背景透明
qs: `transparent`  
|參數|資料|
|:----|:----|
|1|背景透明，只留下倒數本身|

## 使用方式
於網址後方加上上方提供的 `qs` (query string)  
`obs.html?style=lights&target=eve` → 燈串樣式，倒數到平安夜

`obs.html?style=bar&transparent=1&title=聖誕節倒數` → 透明背景的小橫條，標題改成「聖誕節倒數」
