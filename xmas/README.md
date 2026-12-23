# 小工具-聖誕節倒數（純文字）
[`https://tools.nekolive.net/xmas/`](https://tools.nekolive.net/xmas/)  

一行字倒數到 12/25，背景透明。在瀏覽器打開是設定頁，調好後複製「OBS 瀏覽器來源」的網址貼到 OBS，之後改設定不用換網址。  
OBS 裡原本的網址照樣能用。要用瀏覽器直接看畫面，網址加 `obs=1`。

聖誕節當天會顯示結束訊息，12/26 起自動倒數到明年。

## 用網址帶設定
|qs|資料|預設|
|:----|:----|:----|
|y|倒數到哪一年的 12/25|今年，12/26 起是明年|
|end|結束訊息，`[y]` 會換成年份|`🎄 聖誕快樂！`|
|color|文字顏色|`#ffffff`|
|outline|外框顏色|`#202020`|
|font|字體|`Noto Sans JP`|
|size|字體大小，可以加 `px`、`%`、`rem`|`50`|

網址裡的 `#` 要寫成 `%23`，或直接省略。

`?end=Merry Christmas [y]!&y=2025&obs=1` → 2025 的聖誕節已經過了，會直接顯示 `Merry Christmas 2025!`，可以用來預覽結束訊息。

## OBS 自訂 CSS
```css
@import url('https://fonts.googleapis.com/css2?family=Roboto+Mono&display=swap');
html, body { 
    font-family: 'Roboto Mono', monospace; 
    --timer-font-color: #ffffff;
    --timer-outline-color: #202020;
}
```
